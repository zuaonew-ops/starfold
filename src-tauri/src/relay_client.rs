//! 远程设备客户端（Relay client）。
//!
//! 前端只认虚拟路径 rw://<id>/<内部路径>，真正的 HTTP 请求都由这里转发，
//! 令牌留在 Rust 侧，页面里看不到，也不会进浏览器历史或反代日志。
//! 每个命令都先按设备 ID 找到中转设备，再调用对方只读服务的 /api/* 接口。

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use futures_util::StreamExt;
use reqwest::header::{CONTENT_LENGTH, CONTENT_TYPE};
use serde_json::{json, Value};
use tauri::State;
use tokio::io::AsyncWriteExt;
use tokio_util::io::ReaderStream;

use crate::relay::{fetch_devices, RelayDevice, RelayState};

const API_TIMEOUT: Duration = Duration::from_secs(30);
const TRANSFER_TIMEOUT: Duration = Duration::from_secs(600);
const MAX_BLOB_BYTES: u64 = 64 * 1024 * 1024;

fn client(timeout: Duration) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(8))
        .timeout(timeout)
        .build()
        .map_err(|err| format!("无法创建网络请求：{}", err))
}

fn endpoint(device: &RelayDevice, path: &str) -> String {
    format!("{}{}", device.url.trim_end_matches('/'), path)
}

async fn resolve_device(state: &RelayState, id: &str) -> Result<RelayDevice, String> {
    if let Some(device) = state.cached_device(id) {
        return Ok(device);
    }
    let devices = fetch_devices(&state.relay_url(), &state.relay_password()).await?;
    state.cache_devices(&devices);
    devices
        .into_iter()
        .find(|device| device.id == id)
        .ok_or_else(|| "这台设备已经离线。".to_string())
}

fn api_error(status: u16, text: &str) -> String {
    let message = serde_json::from_str::<Value>(text)
        .ok()
        .and_then(|value| value.get("error").and_then(Value::as_str).map(str::to_string))
        .unwrap_or_else(|| text.trim().to_string());
    if message.is_empty() {
        format!("远程设备返回 HTTP {}。", status)
    } else {
        message
    }
}

fn elapsed_stamp() -> String {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|value| value.as_nanos())
        .unwrap_or(0);
    format!("{}-{}", std::process::id(), now)
}

fn safe_file_name(name: &str) -> String {
    let last = name.rsplit(['\\', '/']).next().unwrap_or(name);
    let cleaned: String = last
        .chars()
        .map(|ch| match ch {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            other => other,
        })
        .collect();
    if cleaned.trim().is_empty() {
        "remote-file".to_string()
    } else {
        cleaned
    }
}

fn temp_file(name: &str) -> PathBuf {
    std::env::temp_dir()
        .join("DirwiseRemote")
        .join(format!("{}-{}", elapsed_stamp(), safe_file_name(name)))
}

async fn expect_json(response: reqwest::Response) -> Result<Value, String> {
    let status = response.status();
    let text = response.text().await.unwrap_or_default();
    if !status.is_success() {
        return Err(api_error(status.as_u16(), &text));
    }
    if text.trim().is_empty() {
        return Ok(Value::Null);
    }
    serde_json::from_str(&text).map_err(|err| format!("远程设备返回的数据无法解析：{}", err))
}

async fn download_to(
    client: &reqwest::Client,
    device: &RelayDevice,
    remote_path: &str,
    target: &Path,
) -> Result<u64, String> {
    let response = client
        .get(endpoint(device, "/api/download"))
        .query(&[("path", remote_path)])
        .header("X-Dirwise-Token", &device.token)
        .send()
        .await
        .map_err(|err| format!("无法连接远程设备：{}", err))?;
    let status = response.status();
    if !status.is_success() {
        let text = response.text().await.unwrap_or_default();
        return Err(api_error(status.as_u16(), &text));
    }
    if let Some(parent) = target.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|err| format!("无法创建临时文件夹：{}", err))?;
    }
    let mut file = tokio::fs::File::create(target)
        .await
        .map_err(|err| format!("无法创建临时文件：{}", err))?;
    let mut stream = response.bytes_stream();
    let mut total: u64 = 0;
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|err| format!("传输中断：{}", err))?;
        total += chunk.len() as u64;
        file.write_all(&chunk)
            .await
            .map_err(|err| format!("无法写入临时文件：{}", err))?;
    }
    file.flush()
        .await
        .map_err(|err| format!("无法保存临时文件：{}", err))?;
    Ok(total)
}

async fn upload_file(
    client: &reqwest::Client,
    device: &RelayDevice,
    local: &Path,
    dir: &str,
    name: &str,
    overwrite: bool,
) -> Result<Value, String> {
    let file = tokio::fs::File::open(local)
        .await
        .map_err(|err| format!("无法读取本地文件：{}", err))?;
    let size = file
        .metadata()
        .await
        .map(|meta| meta.len())
        .unwrap_or(0);
    let body = reqwest::Body::wrap_stream(ReaderStream::new(file));
    let response = client
        .post(endpoint(device, "/api/upload"))
        .query(&[
            ("path", dir.to_string()),
            ("name", name.to_string()),
            ("overwrite", if overwrite { "1" } else { "0" }.to_string()),
        ])
        .header("X-Dirwise-Token", &device.token)
        .header(CONTENT_LENGTH, size.to_string())
        .body(body)
        .send()
        .await
        .map_err(|err| format!("无法上传到远程设备：{}", err))?;
    expect_json(response).await
}

async fn replace_file(temp: &Path, target: &Path, overwrite: bool) -> Result<(), String> {
    if target.exists() {
        if !overwrite {
            return Err("目标文件夹中已有同名文件。".to_string());
        }
        tokio::fs::remove_file(target)
            .await
            .map_err(|err| format!("无法替换已有文件：{}", err))?;
    }
    if let Some(parent) = target.parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|err| format!("无法创建目标文件夹：{}", err))?;
    }
    tokio::fs::rename(temp, target)
        .await
        .map_err(|err| format!("无法保存文件：{}", err))
}

/* ------------------------------- 命令 ---------------------------------- */

#[tauri::command]
pub async fn relay_api(
    state: State<'_, RelayState>,
    id: String,
    method: String,
    path: String,
    query: Option<HashMap<String, String>>,
    body: Option<Value>,
) -> Result<Value, String> {
    let device = resolve_device(&state, &id).await?;
    let client = client(API_TIMEOUT)?;
    let verb = reqwest::Method::from_bytes(method.to_uppercase().as_bytes())
        .map_err(|_| "不支持的请求方法。".to_string())?;
    let mut request = client
        .request(verb, endpoint(&device, &path))
        .header("X-Dirwise-Token", &device.token);
    if let Some(query) = query {
        request = request.query(&query);
    }
    if let Some(body) = body {
        request = request.json(&body);
    }
    let response = request
        .send()
        .await
        .map_err(|err| format!("无法连接远程设备：{}", err))?;
    let status = response.status().as_u16();
    let text = response.text().await.unwrap_or_default();
    let data = if text.trim().is_empty() {
        Value::Null
    } else {
        serde_json::from_str::<Value>(&text).unwrap_or(Value::String(text))
    };
    Ok(json!({ "status": status, "data": data }))
}

#[tauri::command]
pub async fn relay_blob(
    state: State<'_, RelayState>,
    id: String,
    path: String,
) -> Result<Value, String> {
    let device = resolve_device(&state, &id).await?;
    let client = client(API_TIMEOUT)?;
    let response = client
        .get(endpoint(&device, "/api/raw"))
        .query(&[("path", path)])
        .header("X-Dirwise-Token", &device.token)
        .send()
        .await
        .map_err(|err| format!("无法连接远程设备：{}", err))?;
    let status = response.status();
    if !status.is_success() {
        let text = response.text().await.unwrap_or_default();
        return Err(api_error(status.as_u16(), &text));
    }
    let content_type = response
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("application/octet-stream")
        .to_string();
    if response.content_length().unwrap_or(0) > MAX_BLOB_BYTES {
        return Err("文件太大，无法在应用内预览。".to_string());
    }
    let bytes = response
        .bytes()
        .await
        .map_err(|err| format!("无法读取远程文件：{}", err))?;
    if bytes.len() as u64 > MAX_BLOB_BYTES {
        return Err("文件太大，无法在应用内预览。".to_string());
    }
    Ok(json!({
        "base64": BASE64.encode(&bytes),
        "content_type": content_type,
        "size": bytes.len(),
    }))
}

#[tauri::command]
pub async fn relay_open(
    state: State<'_, RelayState>,
    id: String,
    path: String,
) -> Result<String, String> {
    let device = resolve_device(&state, &id).await?;
    let client = client(TRANSFER_TIMEOUT)?;
    let target = temp_file(&path);
    if let Err(err) = download_to(&client, &device, &path, &target).await {
        let _ = tokio::fs::remove_file(&target).await;
        return Err(err);
    }
    let display = target.to_string_lossy().to_string();
    if let Err(err) = opener::open(&target) {
        return Err(format!("无法打开文件：{}", err));
    }
    Ok(display)
}

#[tauri::command]
pub async fn relay_create_file(
    state: State<'_, RelayState>,
    id: String,
    dir: String,
    name: String,
) -> Result<Value, String> {
    let device = resolve_device(&state, &id).await?;
    let client = client(API_TIMEOUT)?;
    let response = client
        .post(endpoint(&device, "/api/upload"))
        .query(&[
            ("path", dir),
            ("name", name),
            ("overwrite", "0".to_string()),
        ])
        .header("X-Dirwise-Token", &device.token)
        .body("")
        .send()
        .await
        .map_err(|err| format!("无法连接远程设备：{}", err))?;
    expect_json(response).await
}

#[tauri::command]
pub async fn relay_copy_file(
    state: State<'_, RelayState>,
    id: String,
    from: String,
    to_dir: String,
    name: String,
    overwrite: bool,
) -> Result<Value, String> {
    let device = resolve_device(&state, &id).await?;
    let client = client(TRANSFER_TIMEOUT)?;
    let temp = temp_file(&from);
    download_to(&client, &device, &from, &temp).await?;
    let uploaded = upload_file(&client, &device, &temp, &to_dir, &name, overwrite).await;
    let _ = tokio::fs::remove_file(&temp).await;
    uploaded
}

#[tauri::command]
pub async fn relay_upload_local(
    state: State<'_, RelayState>,
    id: String,
    local_path: String,
    dir: String,
    name: String,
    overwrite: bool,
) -> Result<Value, String> {
    let device = resolve_device(&state, &id).await?;
    let client = client(TRANSFER_TIMEOUT)?;
    upload_file(&client, &device, Path::new(&local_path), &dir, &name, overwrite).await
}

#[tauri::command]
pub async fn relay_download_local(
    state: State<'_, RelayState>,
    id: String,
    remote_path: String,
    dir: String,
    name: String,
    overwrite: bool,
) -> Result<Value, String> {
    let device = resolve_device(&state, &id).await?;
    let client = client(TRANSFER_TIMEOUT)?;
    let temp = temp_file(&remote_path);
    let size = download_to(&client, &device, &remote_path, &temp).await?;
    let target = Path::new(&dir).join(safe_file_name(&name));
    if let Err(err) = replace_file(&temp, &target, overwrite).await {
        let _ = tokio::fs::remove_file(&temp).await;
        return Err(err);
    }
    Ok(json!({
        "path": target.to_string_lossy(),
        "size": size,
    }))
}

//! HTTP server a API pro vzdálený přístup z prohlížeče.
//!
//! Server běží jen na loopbacku, dokud uživatel nezapne LAN. Veřejný přístup
//! řeší reverzní proxy na jeho serveru. Všechny API cesty (kromě přihlášení)
//! procházejí middlewarem, který vyžaduje token.

use std::collections::HashMap;
use std::io::{Read, SeekFrom};
use std::net::SocketAddr;
use std::path::{Component, Path, PathBuf};
use std::sync::{Arc, RwLock};

use axum::body::Body;
use axum::extract::{ConnectInfo, Request, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode, Uri};
use axum::middleware::{self, Next};
use axum::response::{Html, IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use futures_util::StreamExt;
use percent_encoding::{percent_decode_str, utf8_percent_encode, NON_ALPHANUMERIC};
use serde::Deserialize;
use serde_json::json;
use tokio::io::{AsyncReadExt, AsyncSeekExt, AsyncWriteExt};
use tokio_util::io::ReaderStream;
use walkdir::WalkDir;

use crate::remote_access::{self, Crumb, RemoteConfig};

const INDEX_HTML: &str = include_str!("remote_ui/index.html");
const APP_CSS: &str = include_str!("remote_ui/app.css");
const APP_JS: &str = include_str!("remote_ui/app.js");

const MAX_TEXT_BYTES: usize = 1_048_576;
const MAX_UPLOAD_NAME: usize = 4096;
/// 中转代理转发到本机时加的头：这次请求虽然来自 127.0.0.1，但不是本机打开的。
const RELAY_MARKER: &str = "x-dirwise-relay";

#[derive(Clone)]
pub(crate) struct HttpState {
    pub config: Arc<RwLock<RemoteConfig>>,
    pub version: &'static str,
}

pub(crate) fn router(state: HttpState) -> Router {
    let api = Router::new()
        .route("/status", get(api_status))
        .route("/list", get(api_list))
        .route("/search", get(api_search))
        .route("/text", get(api_text))
        .route("/raw", get(api_raw))
        .route("/download", get(api_download))
        .route("/upload", post(api_upload))
        .route("/mkdir", post(api_mkdir))
        .route("/rename", post(api_rename))
        .route("/delete", post(api_delete))
        .route("/transfer", post(api_transfer))
        .route_layer(middleware::from_fn_with_state(state.clone(), require_auth));

    Router::new()
        .route("/", get(index))
        .route("/app.css", get(app_css))
        .route("/app.js", get(app_js))
        .route("/api/login", post(api_login))
        .route("/api/logout", post(api_logout))
        .nest("/api", api)
        .with_state(state)
}

/* --------------------------------- pomocné -------------------------------- */

#[derive(Debug)]
struct ApiError {
    status: StatusCode,
    message: String,
}

impl ApiError {
    fn new(status: StatusCode, message: impl Into<String>) -> Self {
        ApiError { status, message: message.into() }
    }

    fn bad(message: impl Into<String>) -> Self {
        Self::new(StatusCode::BAD_REQUEST, message)
    }

    fn forbidden(message: impl Into<String>) -> Self {
        Self::new(StatusCode::FORBIDDEN, message)
    }

    fn not_found(message: impl Into<String>) -> Self {
        Self::new(StatusCode::NOT_FOUND, message)
    }

    fn conflict(message: impl Into<String>) -> Self {
        Self::new(StatusCode::CONFLICT, message)
    }

    fn server(message: impl Into<String>) -> Self {
        Self::new(StatusCode::INTERNAL_SERVER_ERROR, message)
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let mut response = (self.status, Json(json!({ "error": self.message }))).into_response();
        response.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
        harden(response)
    }
}

fn error_text(error: crate::AppError) -> String {
    fn flatten(error: &crate::AppError, parts: &mut Vec<String>) {
        for value in error.args.values() {
            match value {
                crate::ErrorArg::Text(text) => parts.push(text.clone()),
                crate::ErrorArg::Number(number) => parts.push(number.to_string()),
                crate::ErrorArg::Error(inner) => flatten(inner, parts),
            }
        }
    }
    let label = match error.key {
        "error.cancelled" => "操作已取消",
        "error.permissionDenied" => "没有访问权限",
        "error.readOnly" => "目标是只读的",
        "error.notFound" => "找不到项目",
        "error.inUse" => "文件正在被占用",
        "error.diskFull" => "磁盘空间不足",
        "error.fileTooLarge" => "文件太大",
        "error.pathTooLong" => "路径太长",
        "error.networkUnavailable" => "网络位置不可用",
        "error.alreadyExists" | "error.exists" => "同名项目已存在",
        "error.intoItself" => "不能复制到自身内部",
        "error.trashRoot" => "不能操作回收站根目录",
        "error.dirNotEmpty" => "文件夹不是空的",
        _ => "操作失败",
    };
    let mut parts = Vec::new();
    flatten(&error, &mut parts);
    if parts.is_empty() {
        label.to_string()
    } else {
        format!("{}：{}", label, parts.join("；"))
    }
}

fn query_map(uri: &Uri) -> HashMap<String, String> {
    let mut map = HashMap::new();
    let Some(query) = uri.query() else { return map };
    for pair in query.split('&') {
        if pair.is_empty() {
            continue;
        }
        let (key, value) = pair.split_once('=').unwrap_or((pair, ""));
        let key = percent_decode_str(&key.replace('+', " ")).decode_utf8_lossy().into_owned();
        let value = percent_decode_str(&value.replace('+', " ")).decode_utf8_lossy().into_owned();
        map.insert(key, value);
    }
    map
}

fn home_path(config: &RemoteConfig) -> Option<PathBuf> {
    if let Some(home) = dirs::home_dir() {
        if let Ok(canonical) = std::fs::canonicalize(home) {
            if remote_access::allowed(config, &canonical) {
                return Some(canonical);
            }
        }
    }
    config.roots.iter().find_map(|root| {
        let canonical = std::fs::canonicalize(remote_access::win_path(root)).ok()?;
        remote_access::allowed(config, &canonical).then_some(canonical)
    })
}

fn resolve_dir(config: &RemoteConfig, raw: &str) -> Result<PathBuf, ApiError> {
    let path = if raw.trim().is_empty() {
        home_path(config).ok_or_else(|| ApiError::not_found("没有共享任何文件夹。"))?
    } else {
        remote_access::canonical_dir(raw)
            .ok_or_else(|| ApiError::not_found(format!("文件夹不存在或无法访问：{}", raw)))?
    };
    if !remote_access::allowed(config, &path) {
        return Err(ApiError::forbidden("该路径不在允许的共享文件夹中。"));
    }
    Ok(path)
}

fn resolve_file(config: &RemoteConfig, raw: &str) -> Result<PathBuf, ApiError> {
    let path = remote_access::canonical_file(raw)
        .ok_or_else(|| ApiError::not_found(format!("文件不存在或无法访问：{}", raw)))?;
    if !remote_access::allowed(config, &path) {
        return Err(ApiError::forbidden("该路径不在允许的共享文件夹中。"));
    }
    Ok(path)
}

fn is_true(value: Option<&String>) -> bool {
    matches!(value.map(String::as_str), Some("1" | "true" | "yes"))
}

fn token_eq(left: &str, right: &str) -> bool {
    let left = left.as_bytes();
    let right = right.as_bytes();
    if left.len() != right.len() {
        return false;
    }
    let mut diff = 0u8;
    for (a, b) in left.iter().zip(right.iter()) {
        diff |= a ^ b;
    }
    diff == 0
}

fn cookie_token(headers: &HeaderMap) -> Option<String> {
    for header in headers.get_all(header::COOKIE).iter() {
        let Ok(text) = header.to_str() else { continue };
        for part in text.split(';') {
            let Some((name, value)) = part.trim().split_once('=') else { continue };
            if name.trim() == "dw" {
                return Some(value.trim().to_string());
            }
        }
    }
    None
}

fn request_token(headers: &HeaderMap) -> Option<String> {
    if let Some(value) = headers.get("x-dirwise-token").and_then(|value| value.to_str().ok()) {
        return Some(value.to_string());
    }
    cookie_token(headers)
}

/// 本机（回环地址）打开网页不用令牌；经中转隧道进来的请求在本机看也来自
/// 127.0.0.1，靠 RELAY_MARKER 区分，避免绕过令牌。
fn is_local(peer: Option<SocketAddr>, headers: &HeaderMap) -> bool {
    let loopback = peer.map(|addr| addr.ip().is_loopback()).unwrap_or(false);
    loopback && !headers.contains_key(RELAY_MARKER)
}

fn authorized(state: &HttpState, headers: &HeaderMap, peer: Option<SocketAddr>) -> bool {
    if is_local(peer, headers) {
        return true;
    }
    let expected = state.config.read().unwrap().token.clone();
    let Some(got) = request_token(headers) else { return false };
    token_eq(&expected, got.trim())
}

fn harden(mut response: Response) -> Response {
    let headers = response.headers_mut();
    headers.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    headers.insert(header::X_FRAME_OPTIONS, HeaderValue::from_static("SAMEORIGIN"));
    headers.insert(header::REFERRER_POLICY, HeaderValue::from_static("no-referrer"));
    headers.insert(
        "Permissions-Policy",
        HeaderValue::from_static("camera=(), microphone=(), geolocation=()"),
    );
    headers.insert(
        header::CONTENT_SECURITY_POLICY,
        HeaderValue::from_static(
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; frame-src 'self' blob:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
        ),
    );
    response
}

fn no_store(mut response: Response) -> Response {
    response.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

/* -------------------------------- middleware ------------------------------- */

async fn require_auth(
    State(state): State<HttpState>,
    request: Request,
    next: Next,
) -> Response {
    // axum 0.8 不再为 Option<ConnectInfo<_>> 实现提取器，直接读连接信息扩展。
    let peer = request
        .extensions()
        .get::<ConnectInfo<SocketAddr>>()
        .map(|ConnectInfo(addr)| *addr);
    if authorized(&state, request.headers(), peer) {
        next.run(request).await
    } else {
        let mut response =
            (StatusCode::UNAUTHORIZED, Json(json!({ "error": "访问令牌无效。" }))).into_response();
        response.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
        harden(response)
    }
}

/* ----------------------------------- UI ----------------------------------- */

async fn index() -> Response {
    let mut response = Html(INDEX_HTML).into_response();
    response.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    harden(response)
}

async fn app_css() -> Response {
    let mut response = (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, "text/css; charset=utf-8"),
            (header::CACHE_CONTROL, "no-cache"),
        ],
        APP_CSS,
    )
        .into_response();
    response.headers_mut().insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    response
}

async fn app_js() -> Response {
    let mut response = (
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, "application/javascript; charset=utf-8"),
            (header::CACHE_CONTROL, "no-cache"),
        ],
        APP_JS,
    )
        .into_response();
    response.headers_mut().insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    response
}

/* --------------------------------- přihlášení ------------------------------ */

#[derive(Deserialize)]
struct LoginBody {
    token: String,
}

async fn api_login(
    State(state): State<HttpState>,
    headers: HeaderMap,
    Json(body): Json<LoginBody>,
) -> Result<Response, ApiError> {
    let expected = state.config.read().unwrap().token.clone();
    if !token_eq(&expected, body.token.trim()) {
        return Err(ApiError::new(StatusCode::UNAUTHORIZED, "令牌无效，请在 Starfold 中检查。"));
    }
    let secure = headers
        .get("x-forwarded-proto")
        .and_then(|value| value.to_str().ok())
        .is_some_and(|value| value.eq_ignore_ascii_case("https"));
    let cookie = format!(
        "dw={}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000{}",
        expected,
        if secure { "; Secure" } else { "" }
    );
    let mut response = Json(json!({ "ok": true, "version": state.version })).into_response();
    response.headers_mut().insert(
        header::SET_COOKIE,
        HeaderValue::from_str(&cookie).map_err(|_| ApiError::server("无法设置登录 Cookie。"))?,
    );
    Ok(no_store(harden(response)))
}

async fn api_logout() -> Response {
    let mut response = Json(json!({ "ok": true })).into_response();
    response.headers_mut().insert(
        header::SET_COOKIE,
        HeaderValue::from_static("dw=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"),
    );
    no_store(harden(response))
}

/* ---------------------------------- status -------------------------------- */

async fn api_status(State(state): State<HttpState>) -> Result<Response, ApiError> {
    let config = state.config.read().unwrap().clone();
    let candidates_config = config.clone();
    let candidates = tokio::task::spawn_blocking(move || remote_access::root_candidates(&candidates_config))
        .await
        .map_err(|err| ApiError::server(format!("无法读取状态：{}", err)))?;
    let roots: Vec<_> = candidates.into_iter().filter(|root| root.enabled && !root.missing).collect();
    let quick = remote_access::quick_links(&config);
    let home = home_path(&config).map(|path| remote_access::display_path(&path));

    let body = json!({
        "version": state.version,
        "platform": std::env::consts::OS,
        "separator": std::path::MAIN_SEPARATOR.to_string(),
        "running": true,
        "enabled": config.enabled,
        "port": config.port,
        "allow_lan": config.allow_lan,
        "public_url": config.public_url,
        "roots": roots,
        "quick": quick,
        "home": home,
    });
    Ok(no_store(Json(body).into_response()))
}

/* ---------------------------------- výpis ---------------------------------- */

async fn api_list(State(state): State<HttpState>, uri: Uri) -> Result<Response, ApiError> {
    let config = state.config.read().unwrap().clone();
    let params = query_map(&uri);
    let raw = params.get("path").map(String::as_str).unwrap_or("");
    let dir = resolve_dir(&config, raw)?;
    let hidden = is_true(params.get("hidden"));

    let list_path = dir.to_string_lossy().to_string();
    let mut entries = tokio::task::spawn_blocking(move || crate::list_dir(list_path, Some(hidden)))
        .await
        .map_err(|err| ApiError::server(format!("无法读取目录：{}", err)))?
        .map_err(|err| ApiError::server(error_text(err)))?;

    for entry in &mut entries {
        entry.path = remote_access::display_path(Path::new(&entry.path));
    }

    let parent = dir.parent().and_then(|parent| {
        remote_access::allowed(&config, parent).then(|| remote_access::display_path(parent))
    });
    let crumbs: Vec<Crumb> = remote_access::crumbs(&dir);
    let name = dir
        .file_name()
        .map(|name| name.to_string_lossy().to_string())
        .unwrap_or_else(|| remote_access::display_path(&dir));
    let path = remote_access::display_path(&dir);

    Ok(no_store(Json(json!({
        "path": path,
        "name": name,
        "parent": parent,
        "crumbs": crumbs,
        "entries": entries,
    }))
    .into_response()))
}

/* --------------------------------- hledání --------------------------------- */

async fn api_search(State(state): State<HttpState>, uri: Uri) -> Result<Response, ApiError> {
    let config = state.config.read().unwrap().clone();
    let params = query_map(&uri);
    let raw = params.get("path").map(String::as_str).unwrap_or("");
    let dir = resolve_dir(&config, raw)?;
    let query = params.get("q").map(String::as_str).unwrap_or("").trim().to_string();
    let hidden = is_true(params.get("hidden"));
    let limit = params
        .get("limit")
        .and_then(|value| value.parse::<usize>().ok())
        .unwrap_or(500)
        .clamp(1, 5000);

    if query.is_empty() {
        return Ok(no_store(Json(json!({ "entries": [], "truncated": false })).into_response()));
    }

    let needle = query.to_lowercase();
    let results = tokio::task::spawn_blocking(move || {
        let mut entries = Vec::new();
        let walker = WalkDir::new(&dir)
            .follow_links(false)
            .into_iter()
            .filter_entry(|item| {
                if item.depth() == 0 {
                    return true;
                }
                let name = item.file_name().to_string_lossy().to_string();
                if item.file_type().is_dir() && crate::is_skipped_dir(item.path(), &name) {
                    return false;
                }
                item.metadata()
                    .map(|meta| crate::is_listed(&name, &meta, hidden))
                    .unwrap_or(!crate::is_system_name(&name))
            });
        let mut truncated = false;
        for item in walker {
            let Ok(item) = item else { continue };
            if item.depth() == 0 {
                continue;
            }
            if !item.file_name().to_string_lossy().to_lowercase().contains(&needle) {
                continue;
            }
            let Ok(metadata) = item.metadata() else { continue };
            entries.push(crate::make_entry(item.path(), &metadata));
            if entries.len() >= limit {
                truncated = true;
                break;
            }
        }
        crate::sort_entries(&mut entries);
        for entry in &mut entries {
            entry.path = remote_access::display_path(Path::new(&entry.path));
        }
        (entries, truncated)
    })
    .await
    .map_err(|err| ApiError::server(format!("搜索失败：{}", err)))?;

    Ok(no_store(Json(json!({ "entries": results.0, "truncated": results.1 })).into_response()))
}

/* ------------------------------- textový náhled ---------------------------- */

struct TextPreview {
    text: String,
    encoding: &'static str,
    size: u64,
    truncated: bool,
}

fn decode_utf16(bytes: &[u8], big_endian: bool) -> String {
    let units: Vec<u16> = bytes
        .chunks_exact(2)
        .map(|pair| {
            if big_endian {
                u16::from_be_bytes([pair[0], pair[1]])
            } else {
                u16::from_le_bytes([pair[0], pair[1]])
            }
        })
        .collect();
    String::from_utf16_lossy(&units)
}

fn looks_utf16(bytes: &[u8]) -> Option<(&'static str, String)> {
    if bytes.len() < 4 || bytes.len() % 2 != 0 {
        return None;
    }
    let pairs = bytes.len() / 2;
    let zeros_even = bytes.chunks_exact(2).filter(|pair| pair[0] == 0).count();
    let zeros_odd = bytes.chunks_exact(2).filter(|pair| pair[1] == 0).count();
    // Text v UTF-16LE má nuly na lichých pozicích, BE na sudých.
    if zeros_odd > pairs * 3 / 10 && zeros_odd > zeros_even * 2 {
        return Some(("UTF-16 LE", decode_utf16(bytes, false)));
    }
    if zeros_even > pairs * 3 / 10 && zeros_even > zeros_odd * 2 {
        return Some(("UTF-16 BE", decode_utf16(bytes, true)));
    }
    None
}

fn decode_text(bytes: &[u8]) -> Option<(&'static str, String)> {
    if bytes.starts_with(&[0xEF, 0xBB, 0xBF]) {
        return Some(("UTF-8", String::from_utf8_lossy(&bytes[3..]).into_owned()));
    }
    if bytes.starts_with(&[0xFF, 0xFE]) {
        return Some(("UTF-16 LE", decode_utf16(&bytes[2..], false)));
    }
    if bytes.starts_with(&[0xFE, 0xFF]) {
        return Some(("UTF-16 BE", decode_utf16(&bytes[2..], true)));
    }
    if let Some(found) = looks_utf16(bytes) {
        return Some(found);
    }
    if bytes.contains(&0) {
        return None;
    }

    // Platný UTF-8? Oříznutý konec (poslední 0–3 bajty) ignorujeme.
    let valid_up_to = match std::str::from_utf8(bytes) {
        Ok(_) => bytes.len(),
        Err(err) => err.valid_up_to(),
    };
    if valid_up_to >= bytes.len().saturating_sub(3) {
        return Some(("UTF-8", String::from_utf8_lossy(&bytes[..valid_up_to]).into_owned()));
    }

    let mut detector = chardetng::EncodingDetector::new();
    detector.feed(bytes, true);
    let encoding = detector.guess(None, true);
    let (text, _, _) = encoding.decode(bytes);
    let text = text.into_owned();
    // Příliš mnoho řídicích znaků znamená, že to není text — binárku
    // v prohlížeči zobrazovat nechceme.
    let control = text
        .chars()
        .filter(|ch| {
            let code = *ch as u32;
            (code < 0x20 && !matches!(*ch, '\n' | '\r' | '\t')) || code == 0x7f
        })
        .count();
    if control > text.chars().count() / 20 + 1 {
        return None;
    }
    Some((encoding.name(), text))
}

fn read_text_preview(path: &Path) -> Result<TextPreview, String> {
    let metadata = std::fs::metadata(path).map_err(|err| format!("无法读取文件：{}", err))?;
    let size = metadata.len();
    let mut file = std::fs::File::open(path).map_err(|err| format!("无法打开文件：{}", err))?;
    let mut bytes = Vec::new();
    file.by_ref()
        .take(MAX_TEXT_BYTES as u64)
        .read_to_end(&mut bytes)
        .map_err(|err| format!("无法读取文件：{}", err))?;
    let truncated = size > bytes.len() as u64;
    let (encoding, mut text) = decode_text(&bytes).ok_or_else(|| "文件看起来是二进制数据。".to_string())?;
    if text.chars().count() > 300_000 {
        text = text.chars().take(300_000).collect();
    }
    Ok(TextPreview { text, encoding, size, truncated })
}

async fn api_text(State(state): State<HttpState>, uri: Uri) -> Result<Response, ApiError> {
    let config = state.config.read().unwrap().clone();
    let params = query_map(&uri);
    let raw = params.get("path").map(String::as_str).unwrap_or("");
    let file = resolve_file(&config, raw)?;
    let preview = tokio::task::spawn_blocking(move || read_text_preview(&file))
        .await
        .map_err(|err| ApiError::server(format!("预览失败：{}", err)))?
        .map_err(ApiError::bad)?;
    Ok(no_store(Json(json!({
        "text": preview.text,
        "encoding": preview.encoding,
        "size": preview.size,
        "truncated": preview.truncated,
    }))
    .into_response()))
}

/* ------------------------------ soubory / stream ---------------------------- */

fn content_disposition(name: &str) -> String {
    let ascii: String = name
        .chars()
        .map(|ch| {
            if ch.is_ascii_graphic() && ch != '"' && ch != '\\' {
                ch
            } else {
                '_'
            }
        })
        .collect();
    format!(
        "attachment; filename=\"{}\"; filename*=UTF-8''{}",
        ascii,
        utf8_percent_encode(name, NON_ALPHANUMERIC)
    )
}

fn parse_range(value: &str, len: u64) -> Option<(u64, u64)> {
    let value = value.trim();
    let ranges = value.strip_prefix("bytes=")?;
    if ranges.contains(',') {
        return None;
    }
    let (start, end) = ranges.split_once('-')?;
    if len == 0 {
        return None;
    }
    if start.trim().is_empty() {
        let suffix = end.trim().parse::<u64>().ok()?;
        if suffix == 0 {
            return None;
        }
        let start = len.saturating_sub(suffix);
        return Some((start, len - 1));
    }
    let start = start.trim().parse::<u64>().ok()?;
    if start >= len {
        return None;
    }
    let end = if end.trim().is_empty() {
        len - 1
    } else {
        end.trim().parse::<u64>().ok()?.min(len - 1)
    };
    if end < start {
        return None;
    }
    Some((start, end))
}

async fn serve_file(
    config: &RemoteConfig,
    uri: &Uri,
    headers: &HeaderMap,
    download: bool,
) -> Result<Response, ApiError> {
    let params = query_map(uri);
    let raw = params.get("path").map(String::as_str).unwrap_or("");
    let file = resolve_file(config, raw)?;
    let metadata = tokio::fs::metadata(&file)
        .await
        .map_err(|err| ApiError::not_found(format!("无法打开文件：{}", err)))?;
    if !metadata.is_file() {
        return Err(ApiError::bad("该路径不是文件。"));
    }
    let len = metadata.len();
    let name = file
        .file_name()
        .map(|name| name.to_string_lossy().to_string())
        .unwrap_or_else(|| "soubor".to_string());
    let mime = if download {
        "application/octet-stream".to_string()
    } else {
        mime_guess::from_path(&file).first_or_octet_stream().essence_str().to_string()
    };

    let range = headers
        .get(header::RANGE)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| parse_range(value, len));
    let (status, start, end) = match range {
        Some((start, end)) => (StatusCode::PARTIAL_CONTENT, start, end),
        None => (StatusCode::OK, 0, len.saturating_sub(1)),
    };
    let length = if len == 0 { 0 } else { end - start + 1 };

    let mut file = tokio::fs::File::open(&file)
        .await
        .map_err(|err| ApiError::not_found(format!("无法打开文件：{}", err)))?;
    if start > 0 {
        file.seek(SeekFrom::Start(start))
            .await
            .map_err(|err| ApiError::server(format!("无法加载文件：{}", err)))?;
    }
    let stream = ReaderStream::new(file.take(length));
    let mut builder = Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, mime)
        .header(header::CONTENT_LENGTH, length.to_string())
        .header(header::ACCEPT_RANGES, "bytes")
        .header(header::CACHE_CONTROL, "private, max-age=0, must-revalidate");
    if status == StatusCode::PARTIAL_CONTENT {
        builder = builder.header(header::CONTENT_RANGE, format!("bytes {}-{}/{}", start, end, len));
    }
    if download {
        if let Ok(value) = HeaderValue::from_str(&content_disposition(&name)) {
            builder = builder.header(header::CONTENT_DISPOSITION, value);
        }
    }
    let response = builder
        .body(Body::from_stream(stream))
        .map_err(|err| ApiError::server(format!("无法构建响应：{}", err)))?;
    Ok(response)
}

async fn api_raw(
    State(state): State<HttpState>,
    headers: HeaderMap,
    uri: Uri,
) -> Result<Response, ApiError> {
    let config = state.config.read().unwrap().clone();
    serve_file(&config, &uri, &headers, false).await
}

async fn api_download(
    State(state): State<HttpState>,
    headers: HeaderMap,
    uri: Uri,
) -> Result<Response, ApiError> {
    let config = state.config.read().unwrap().clone();
    serve_file(&config, &uri, &headers, true).await
}

/* --------------------------------- zápis ---------------------------------- */

fn validate_name(name: &str) -> Result<(), ApiError> {
    if name.is_empty() || name.len() > MAX_UPLOAD_NAME {
        return Err(ApiError::bad("名称无效。"));
    }
    if name == "." || name == ".." {
        return Err(ApiError::bad("名称无效。"));
    }
    if name.ends_with(' ') || name.ends_with('.') {
        return Err(ApiError::bad("名称不能以句点或空格结尾。"));
    }
    if name.chars().any(|ch| ch < ' ' || matches!(ch, '<' | '>' | ':' | '"' | '|' | '?' | '*')) {
        return Err(ApiError::bad("名称包含 Windows 不允许的字符。"));
    }
    let stem = name.split('.').next().unwrap_or(name).to_ascii_uppercase();
    let reserved = matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || (stem.len() == 4
            && (stem.starts_with("COM") || stem.starts_with("LPT"))
            && stem.as_bytes()[3].is_ascii_digit());
    if reserved {
        return Err(ApiError::bad("该名称是 Windows 保留名称。"));
    }
    Ok(())
}

/// Relativní cesta z uploadu: "slozka/soubor.txt". Odmítne absolutní cesty,
/// "..", prázdné komponenty i neplatné znaky.
fn safe_relative(name: &str) -> Result<PathBuf, ApiError> {
    let normalized = name.replace('\\', "/");
    if normalized.starts_with('/') {
        return Err(ApiError::bad("路径无效。"));
    }
    let mut path = PathBuf::new();
    for part in normalized.split('/') {
        if part.is_empty() || part == "." {
            continue;
        }
        if part == ".." {
            return Err(ApiError::bad("路径无效。"));
        }
        validate_name(part)?;
        path.push(part);
    }
    if path.as_os_str().is_empty() {
        return Err(ApiError::bad("缺少文件名。"));
    }
    if path.components().any(|component| !matches!(component, Component::Normal(_))) {
        return Err(ApiError::bad("路径无效。"));
    }
    Ok(path)
}

/// Vytvoří chybějící rodičovské složky a každou canonicalizuje. Tím se do
/// povoleného kořene nedostane ani symlink/junction, který vede ven.
fn ensure_parent(
    config: &RemoteConfig,
    base: &Path,
    relative: &Path,
) -> Result<(PathBuf, PathBuf), ApiError> {
    let parts: Vec<_> = relative.iter().collect();
    let Some((file_name, dirs)) = parts.split_last() else {
        return Err(ApiError::bad("缺少文件名。"));
    };
    let mut current = base.to_path_buf();
    for part in dirs {
        let candidate = current.join(part);
        let canonical = match std::fs::canonicalize(&candidate) {
            Ok(canonical) => canonical,
            Err(_) => {
                std::fs::create_dir(&candidate)
                    .map_err(|err| ApiError::server(format!("无法创建文件夹：{}", err)))?;
                std::fs::canonicalize(&candidate)
                    .map_err(|err| ApiError::server(format!("无法检查文件夹：{}", err)))?
            }
        };
        if !canonical.is_dir() {
            return Err(ApiError::bad("路径中是文件而不是文件夹。"));
        }
        if !remote_access::allowed(config, &canonical) {
            return Err(ApiError::forbidden("路径指向了共享文件夹之外。"));
        }
        current = canonical;
    }
    Ok((current.clone(), current.join(file_name)))
}

async fn write_upload(
    config: &RemoteConfig,
    uri: &Uri,
    body: Body,
) -> Result<Response, ApiError> {
    let params = query_map(uri);
    let raw_dir = params.get("path").map(String::as_str).unwrap_or("");
    let relative = params.get("name").map(String::as_str).unwrap_or("");
    let overwrite = is_true(params.get("overwrite"));
    let dir = resolve_dir(config, raw_dir)?;
    let relative = safe_relative(relative)?;
    let (parent, target) = ensure_parent(config, &dir, &relative)?;

    let existing = std::fs::symlink_metadata(&target).ok();
    if let Some(metadata) = &existing {
        if metadata.is_dir() {
            return Err(ApiError::conflict("该位置已有同名文件夹。"));
        }
        if !overwrite {
            return Err(ApiError::conflict(format!(
                "文件已存在：{}",
                remote_access::display_path(&target)
            )));
        }
    }

    let random = {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|value| value.as_nanos())
            .unwrap_or(0);
        format!("{}-{}", std::process::id(), now)
    };
    let temp = parent.join(format!(".dirwise-upload-{}.part", random));
    let mut file = tokio::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&temp)
        .await
        .map_err(|err| ApiError::server(format!("无法创建临时文件：{}", err)))?;

    let mut stream = body.into_data_stream();
    let mut total: u64 = 0;
    while let Some(chunk) = stream.next().await {
        let chunk = match chunk {
            Ok(chunk) => chunk,
            Err(err) => {
                let _ = tokio::fs::remove_file(&temp).await;
                return Err(ApiError::bad(format!("传输中断：{}", err)));
            }
        };
        total += chunk.len() as u64;
        if let Err(err) = file.write_all(&chunk).await {
            let _ = tokio::fs::remove_file(&temp).await;
            return Err(ApiError::server(format!("无法写入文件：{}", err)));
        }
    }
    if let Err(err) = file.flush().await {
        let _ = tokio::fs::remove_file(&temp).await;
        return Err(ApiError::server(format!("无法完成文件写入：{}", err)));
    }
    drop(file);

    if existing.is_some() {
        if let Err(err) = tokio::fs::remove_file(&target).await {
            let _ = tokio::fs::remove_file(&temp).await;
            return Err(ApiError::server(format!("无法替换原文件：{}", err)));
        }
    }
    if let Err(err) = tokio::fs::rename(&temp, &target).await {
        let _ = tokio::fs::remove_file(&temp).await;
        return Err(ApiError::server(format!("无法保存文件：{}", err)));
    }

    Ok(no_store(Json(json!({
        "ok": true,
        "path": remote_access::display_path(&target),
        "size": total,
    }))
    .into_response()))
}

async fn api_upload(State(state): State<HttpState>, uri: Uri, body: Body) -> Result<Response, ApiError> {
    let config = state.config.read().unwrap().clone();
    write_upload(&config, &uri, body).await
}

#[derive(Deserialize)]
struct MkdirBody {
    path: String,
    name: String,
}

async fn api_mkdir(State(state): State<HttpState>, Json(body): Json<MkdirBody>) -> Result<Response, ApiError> {
    let config = state.config.read().unwrap().clone();
    let dir = resolve_dir(&config, &body.path)?;
    validate_name(&body.name)?;
    if body.name.contains(['/', '\\']) {
        return Err(ApiError::bad("文件夹名称不能包含斜杠。"));
    }
    let target = dir.join(&body.name);
    if target.exists() {
        return Err(ApiError::conflict("同名文件夹或文件已存在。"));
    }
    tokio::fs::create_dir(&target)
        .await
        .map_err(|err| ApiError::server(format!("无法创建文件夹：{}", err)))?;
    Ok(no_store(Json(json!({
        "ok": true,
        "path": remote_access::display_path(&target),
    }))
    .into_response()))
}

#[derive(Deserialize)]
struct RenameBody {
    path: String,
    name: String,
}

async fn api_rename(State(state): State<HttpState>, Json(body): Json<RenameBody>) -> Result<Response, ApiError> {
    let config = state.config.read().unwrap().clone();
    let source = resolve_file(&config, &body.path)
        .or_else(|_| resolve_dir(&config, &body.path))?;
    if remote_access::is_root(&config, &source) {
        return Err(ApiError::forbidden("无法重命名共享根文件夹。"));
    }
    validate_name(&body.name)?;
    if body.name.contains(['/', '\\']) {
        return Err(ApiError::bad("名称不能包含斜杠。"));
    }
    let parent = source
        .parent()
        .ok_or_else(|| ApiError::bad("项目没有父文件夹。"))?;
    let target = parent.join(&body.name);
    if remote_access::normalize_key(&target) != remote_access::normalize_key(&source) && target.exists() {
        return Err(ApiError::conflict("同名项目已存在。"));
    }
    tokio::fs::rename(&source, &target)
        .await
        .map_err(|err| ApiError::server(format!("重命名失败：{}", err)))?;
    Ok(no_store(Json(json!({
        "ok": true,
        "path": remote_access::display_path(&target),
    }))
    .into_response()))
}

#[derive(Deserialize)]
struct DeleteBody {
    #[serde(default)]
    paths: Vec<String>,
    #[serde(default)]
    permanent: bool,
}

async fn api_delete(State(state): State<HttpState>, Json(body): Json<DeleteBody>) -> Result<Response, ApiError> {
    let config = state.config.read().unwrap().clone();
    if body.paths.is_empty() {
        return Err(ApiError::bad("没有可删除的项目。"));
    }
    if body.paths.len() > 1000 {
        return Err(ApiError::bad("一次最多删除 1000 个项目。"));
    }

    let mut paths = Vec::new();
    for raw in body.paths {
        let source = resolve_file(&config, &raw).or_else(|_| resolve_dir(&config, &raw))?;
        if remote_access::is_root(&config, &source) {
            return Err(ApiError::forbidden("无法删除共享根文件夹。"));
        }
        paths.push(remote_access::display_path(&source));
    }
    paths.sort();
    paths.dedup();

    let recycle = !body.permanent;
    let results = tokio::task::spawn_blocking(move || {
        let ops = paths.into_iter().map(|path| crate::fileop::Op::Delete { path }).collect();
        crate::fileop::perform(
            ops,
            crate::fileop::Options { recycle, elevate: false, owner: 0 },
        )
    })
    .await
    .map_err(|err| ApiError::server(format!("删除失败：{}", err)))?
    .map_err(|err| ApiError::server(error_text(err)))?;

    let mut failed = Vec::new();
    let mut done = 0;
    for result in results {
        match result {
            Ok(_) => done += 1,
            Err((path, code)) => failed.push(json!({
                "path": path,
                "error": error_text(crate::fileop::describe_hr(code)),
            })),
        }
    }
    Ok(no_store(Json(json!({ "ok": failed.is_empty(), "done": done, "failed": failed })).into_response()))
}

#[derive(Deserialize)]
struct TransferBody {
    #[serde(default)]
    sources: Vec<String>,
    dest: String,
    #[serde(default, rename = "move")]
    move_items: bool,
    #[serde(default)]
    overwrite: bool,
}

async fn api_transfer(State(state): State<HttpState>, Json(body): Json<TransferBody>) -> Result<Response, ApiError> {
    let config = state.config.read().unwrap().clone();
    if body.sources.is_empty() {
        return Err(ApiError::bad("没有选择任何项目。"));
    }
    if body.sources.len() > 1000 {
        return Err(ApiError::bad("一次最多移动或复制 1000 个项目。"));
    }
    let dest = resolve_dir(&config, &body.dest)?;

    let mut sources = Vec::new();
    for raw in body.sources {
        let source = resolve_file(&config, &raw).or_else(|_| resolve_dir(&config, &raw))?;
        if remote_access::is_root(&config, &source) {
            return Err(ApiError::forbidden("无法移动或复制共享根文件夹。"));
        }
        sources.push(source);
    }

    let mut conflicts = Vec::new();
    if !body.overwrite {
        for source in &sources {
            let Some(name) = source.file_name() else { continue };
            if dest.join(name).exists() {
                conflicts.push(json!({
                    "name": name.to_string_lossy(),
                    "path": remote_access::display_path(&dest.join(name)),
                }));
            }
        }
    }
    if !conflicts.is_empty() {
        return Ok((
            StatusCode::CONFLICT,
            Json(json!({
                "error": "目标文件夹中已有同名项目。",
                "conflicts": conflicts,
            })),
        )
            .into_response());
    }

    let dest_text = remote_access::display_path(&dest);
    let move_items = body.move_items;
    let results = tokio::task::spawn_blocking(move || {
        let mut ops = Vec::new();
        for source in sources {
            let name = source
                .file_name()
                .map(|name| name.to_string_lossy().to_string())
                .unwrap_or_default();
            let from = remote_access::display_path(&source);
            if move_items {
                ops.push(crate::fileop::Op::Move { from, to_dir: dest_text.clone(), name });
            } else {
                ops.push(crate::fileop::Op::Copy { from, to_dir: dest_text.clone(), name });
            }
        }
        crate::fileop::perform(
            ops,
            crate::fileop::Options { recycle: false, elevate: false, owner: 0 },
        )
    })
    .await
    .map_err(|err| ApiError::server(format!("移动或复制失败：{}", err)))?
    .map_err(|err| ApiError::server(error_text(err)))?;

    let mut failed = Vec::new();
    let mut done = 0;
    for result in results {
        match result {
            Ok(_) => done += 1,
            Err((path, code)) => failed.push(json!({
                "path": path,
                "error": error_text(crate::fileop::describe_hr(code)),
            })),
        }
    }
    Ok(no_store(Json(json!({ "ok": failed.is_empty(), "done": done, "failed": failed })).into_response()))
}

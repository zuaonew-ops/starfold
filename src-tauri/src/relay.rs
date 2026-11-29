//! 远程设备中转（Relay）。
//!
//! 每台运行 Dirwise 的电脑作为 agent 连到公共服务器上的 /relay/agent。
//! 别人访问服务器上的 /d/<设备ID>/ 时，服务器把 HTTP 字节流通过同一条
//! WebSocket 隧道送回这台电脑，再连到本机 127.0.0.1 的远程访问服务。
//! 本机远程服务只监听回环地址，不需要公网端口、路由器映射或密钥。

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::time::Duration;

use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tauri::{AppHandle, Manager, State};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio::sync::{mpsc, Mutex as AsyncMutex};
use tokio_tungstenite::{connect_async, tungstenite::Message};

use crate::remote_access::RemoteAccessState;

const DEFAULT_RELAY_URL: &str = "";
const RECONNECT_DELAY: Duration = Duration::from_secs(3);

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct RelayConfig {
    #[serde(default)]
    pub enabled: bool,
    #[serde(default = "default_relay_url")]
    pub relay_url: String,
    #[serde(default)]
    pub password: String,
    #[serde(default)]
    pub device_id: String,
    #[serde(default = "default_device_name")]
    pub device_name: String,
}

fn default_relay_url() -> String {
    DEFAULT_RELAY_URL.to_string()
}

fn default_device_name() -> String {
    std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_else(|_| "我的电脑".to_string())
}

impl Default for RelayConfig {
    fn default() -> Self {
        RelayConfig {
            enabled: false,
            relay_url: default_relay_url(),
            password: String::new(),
            device_id: new_device_id(),
            device_name: default_device_name(),
        }
    }
}

pub struct RelayState {
    config: Arc<RwLock<RelayConfig>>,
    config_path: PathBuf,
    task: Mutex<Option<tauri::async_runtime::JoinHandle<()>>>,
    connected: AtomicBool,
    last_error: Mutex<Option<String>>,
    start_lock: tokio::sync::Mutex<()>,
    devices: Mutex<HashMap<String, RelayDevice>>,
}

impl RelayState {
    pub fn new(app: &AppHandle) -> Self {
        let dir = app
            .path()
            .app_data_dir()
            .unwrap_or_else(|_| dirs::data_dir().unwrap_or_else(|| PathBuf::from(".")).join("com.krystof2ops.finderwin"));
        let config_path = dir.join("relay.json");
        let mut config = load_config(&config_path);
        let mut changed = false;
        if !valid_id(&config.device_id) {
            config.device_id = new_device_id();
            changed = true;
        }
        config.device_name = clean_device_name(&config.device_name);
        config.relay_url = clean_relay_url(&config.relay_url).unwrap_or_default();
        if changed {
            let _ = save_config(&config_path, &config);
        }
        RelayState {
            config: Arc::new(RwLock::new(config)),
            config_path,
            task: Mutex::new(None),
            connected: AtomicBool::new(false),
            last_error: Mutex::new(None),
            start_lock: tokio::sync::Mutex::new(()),
            devices: Mutex::new(HashMap::new()),
        }
    }

    fn snapshot(&self) -> RelayConfig {
        self.config.read().unwrap().clone()
    }

    pub(crate) fn relay_url(&self) -> String {
        self.config.read().unwrap().relay_url.clone()
    }

    pub(crate) fn relay_password(&self) -> String {
        self.config.read().unwrap().password.clone()
    }

    pub(crate) fn cache_devices(&self, devices: &[RelayDevice]) {
        let mut cache = self.devices.lock().unwrap();
        cache.clear();
        for device in devices {
            cache.insert(device.id.clone(), device.clone());
        }
    }

    pub(crate) fn cached_device(&self, id: &str) -> Option<RelayDevice> {
        self.devices.lock().unwrap().get(id).cloned()
    }

    pub(crate) fn is_enabled(&self) -> bool {
        self.config.read().unwrap().enabled
    }

    fn save(&self) -> Result<(), String> {
        save_config(&self.config_path, &self.snapshot())
    }

    fn set_connected(&self, value: bool) {
        self.connected.store(value, Ordering::Relaxed);
    }

    fn set_error(&self, message: Option<String>) {
        *self.last_error.lock().unwrap() = message;
    }
}

fn load_config(path: &Path) -> RelayConfig {
    match std::fs::read(path) {
        Ok(bytes) => serde_json::from_slice::<RelayConfig>(&bytes).unwrap_or_else(|_| {
            let _ = std::fs::rename(path, path.with_extension("json.bad"));
            RelayConfig::default()
        }),
        Err(_) => RelayConfig::default(),
    }
}

fn save_config(path: &Path, config: &RelayConfig) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|err| format!("无法保存中转设置：{}", err))?;
    }
    let json = serde_json::to_vec_pretty(config).map_err(|err| format!("无法保存中转设置：{}", err))?;
    let temp = path.with_extension("json.tmp");
    std::fs::write(&temp, json).map_err(|err| format!("无法保存中转设置：{}", err))?;
    let _ = std::fs::remove_file(path);
    std::fs::rename(&temp, path).map_err(|err| format!("无法保存中转设置：{}", err))
}

fn new_device_id() -> String {
    let mut bytes = [0u8; 8];
    if getrandom::getrandom(&mut bytes).is_err() {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|value| value.as_nanos())
            .unwrap_or(0);
        for (index, byte) in bytes.iter_mut().enumerate() {
            *byte = ((now >> ((index % 8) * 8)) as u8) ^ (index as u8).wrapping_mul(31);
        }
    }
    bytes.iter().map(|byte| format!("{:02x}", byte)).collect()
}

fn valid_id(id: &str) -> bool {
    id.len() >= 6
        && id.len() <= 32
        && id.bytes().all(|byte| byte.is_ascii_hexdigit() || byte == b'-')
}

fn clean_device_name(raw: &str) -> String {
    let mut name: String = raw
        .chars()
        .filter(|ch| !ch.is_control() && *ch != '\n' && *ch != '\r')
        .take(40)
        .collect();
    name = name.trim().to_string();
    if name.is_empty() {
        name = default_device_name();
        name = name.chars().take(40).collect();
    }
    name
}

/// 中转服务器的默认端口；只填 IP 时自动补上。
const DEFAULT_RELAY_PORT: u16 = 10499;

fn clean_relay_url(raw: &str) -> Result<String, String> {
    let mut text = raw.trim().trim_end_matches('/').to_string();
    if text.is_empty() {
        return Err("请先填写中转服务器地址。".into());
    }
    if text.starts_with("ws://") || text.starts_with("wss://") {
        return Err("请填写 http:// 或 https:// 开头的中转服务器地址。".into());
    }
    if !text.starts_with("http://") && !text.starts_with("https://") {
        text = format!("http://{}", text);
    }
    let parsed = tauri::Url::parse(&text).map_err(|_| "中转服务器地址格式不正确。".to_string())?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return Err("中转服务器地址必须以 http:// 或 https:// 开头。".into());
    }
    if parsed.host_str().is_none() {
        return Err("中转服务器地址缺少主机名。".into());
    }
    if parsed.port().is_none() && (parsed.path().is_empty() || parsed.path() == "/") {
        // 只填 IP 的时候用 Dirwise 中转的默认端口，省得用户记端口号。
        text = format!("{}:{}", text.trim_end_matches('/'), DEFAULT_RELAY_PORT);
    }
    if !parsed.path().is_empty() && parsed.path() != "/" {
        // 支持反代前缀，但去掉末尾斜杠；注册表路径会接在后面。
        text = text.trim_end_matches('/').to_string();
    }
    Ok(text)
}

#[derive(Serialize)]
pub(crate) struct RelayStatus {
    pub enabled: bool,
    pub connected: bool,
    pub device_id: String,
    pub device_name: String,
    pub relay_url: String,
    pub password_set: bool,
    pub password: String,
    pub registry_url: String,
    pub share_url: String,
    pub last_error: Option<String>,
    pub version: String,
}

fn relay_status_of(state: &RelayState) -> RelayStatus {
    let config = state.snapshot();
    RelayStatus {
        enabled: config.enabled,
        connected: state.connected.load(Ordering::Relaxed),
        device_id: config.device_id,
        device_name: config.device_name,
        registry_url: format!("{}/relay/api/devices", config.relay_url),
        share_url: format!("{}/share/", config.relay_url),
        password_set: !config.password.trim().is_empty(),
        password: config.password,
        relay_url: config.relay_url,
        last_error: state.last_error.lock().unwrap().clone(),
        version: env!("CARGO_PKG_VERSION").to_string(),
    }
}

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct RelayDevice {
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub version: String,
    pub url: String,
    pub token: String,
    #[serde(default)]
    pub online: bool,
    #[serde(default)]
    pub share_url: Option<String>,
}

#[derive(Deserialize)]
struct RegistryResponse {
    devices: Vec<RelayDevice>,
}

pub(crate) async fn fetch_devices(base: &str, password: &str) -> Result<Vec<RelayDevice>, String> {
    let url = format!("{}/relay/api/devices", base.trim_end_matches('/'));
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(8))
        .build()
        .map_err(|err| format!("无法创建网络请求：{}", err))?;
    let mut request = client.get(&url);
    let password = password.trim();
    if !password.is_empty() {
        request = request.header("X-Dirwise-Password", password);
    }
    let response = request
        .send()
        .await
        .map_err(|err| format!("无法连接中转服务器：{}", err))?;
    if response.status() == reqwest::StatusCode::UNAUTHORIZED {
        return Err("中转服务器需要密码，请填写服务器的访问密码。".into());
    }
    if !response.status().is_success() {
        return Err(format!("中转服务器返回 HTTP {}。", response.status().as_u16()));
    }
    let payload: RegistryResponse = response
        .json()
        .await
        .map_err(|err| format!("中转服务器返回的数据无法解析：{}", err))?;
    Ok(payload.devices)
}

fn ws_endpoint(base: &str) -> Result<String, String> {
    let base = base.trim_end_matches('/');
    let endpoint = if let Some(rest) = base.strip_prefix("https://") {
        format!("wss://{}", rest)
    } else if let Some(rest) = base.strip_prefix("http://") {
        format!("ws://{}", rest)
    } else if base.starts_with("wss://") || base.starts_with("ws://") {
        base.to_string()
    } else {
        return Err("中转服务器地址必须以 http:// 或 https:// 开头。".into());
    };
    Ok(format!("{}/relay/agent", endpoint))
}

fn set_connected(app: &AppHandle, value: bool) {
    app.state::<RelayState>().set_connected(value);
}

fn set_error(app: &AppHandle, message: Option<String>) {
    app.state::<RelayState>().set_error(message);
}

pub(crate) async fn start_relay(app: AppHandle, state: &RelayState) -> Result<(), String> {
    let _guard = state.start_lock.lock().await;
    let mut slot = state.task.lock().unwrap();
    if let Some(previous) = slot.take() {
        previous.abort();
    }
    let handle = app.clone();
    *slot = Some(tauri::async_runtime::spawn(async move {
        run_loop(handle).await;
    }));
    Ok(())
}

pub(crate) async fn stop_relay(state: &RelayState) {
    let handle = state.task.lock().unwrap().take();
    if let Some(handle) = handle {
        handle.abort();
    }
    state.set_connected(false);
}

async fn run_loop(app: AppHandle) {
    loop {
        if !app.state::<RelayState>().snapshot().enabled {
            break;
        }
        let result = run_once(&app).await;
        set_connected(&app, false);
        if let Err(err) = result {
            set_error(&app, Some(err));
        }
        tokio::time::sleep(RECONNECT_DELAY).await;
        if !app.state::<RelayState>().snapshot().enabled {
            break;
        }
    }
    set_connected(&app, false);
}

async fn run_once(app: &AppHandle) -> Result<(), String> {
    let remote = app.state::<RemoteAccessState>();
    let (port, token) = remote.relay_endpoint().await?;

    let config = app.state::<RelayState>().snapshot();
    if !config.enabled {
        return Ok(());
    }
    let endpoint = ws_endpoint(&config.relay_url)?;
    let (mut socket, _) = connect_async(&endpoint)
        .await
        .map_err(|err| format!("无法连接中转服务器：{}", err))?;

    let hello = json!({
        "t": "hello",
        "id": config.device_id,
        "name": config.device_name,
        "version": env!("CARGO_PKG_VERSION"),
        "token": token,
    });
    socket
        .send(Message::Text(hello.to_string().into()))
        .await
        .map_err(|err| format!("无法发送设备信息：{}", err))?;

    let (mut sink, mut incoming) = socket.split();
    let (ws_tx, mut ws_rx) = mpsc::unbounded_channel::<Message>();
    let writer = tauri::async_runtime::spawn(async move {
        while let Some(message) = ws_rx.recv().await {
            if sink.send(message).await.is_err() {
                break;
            }
        }
    });

    let streams: Arc<AsyncMutex<HashMap<u32, mpsc::UnboundedSender<Vec<u8>>>>> =
        Arc::new(AsyncMutex::new(HashMap::new()));
    set_connected(app, true);
    set_error(app, None);

    while let Some(message) = incoming.next().await {
        let message = message.map_err(|err| format!("中转连接断开：{}", err))?;
        match message {
            Message::Text(text) => {
                let Ok(value) = serde_json::from_str::<Value>(&text) else { continue };
                match value.get("t").and_then(Value::as_str) {
                    Some("open") => {
                        if let Some(id) = value.get("s").and_then(Value::as_u64) {
                            let stream_id = id as u32;
                            let tx = ws_tx.clone();
                            let map = streams.clone();
                            tauri::async_runtime::spawn(async move {
                                open_stream(stream_id, port, tx, map).await;
                            });
                        }
                    }
                    Some("close") => {
                        if let Some(id) = value.get("s").and_then(Value::as_u64) {
                            streams.lock().await.remove(&(id as u32));
                        }
                    }
                    Some("ping") => {
                        let _ = ws_tx.send(Message::Text(json!({"t": "pong"}).to_string().into()));
                    }
                    _ => {}
                }
            }
            Message::Binary(bytes) => {
                if bytes.len() >= 4 {
                    let id = u32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
                    let payload = bytes[4..].to_vec();
                    let sender = streams.lock().await.get(&id).cloned();
                    if let Some(sender) = sender {
                        let _ = sender.send(payload);
                    }
                }
            }
            Message::Ping(payload) => {
                let _ = ws_tx.send(Message::Pong(payload));
            }
            Message::Close(_) => break,
            _ => {}
        }
    }

    drop(ws_tx);
    let _ = writer.await;
    streams.lock().await.clear();
    set_connected(app, false);
    Ok(())
}

/// 经中转隧道进来的请求在本机看也来自 127.0.0.1。给它补一个标记头，
/// 让本机远程服务不要把它当成"本机打开"而跳过令牌校验。
/// 请求头可能被拆成多个分片，先攒够再一次性写进去。
struct RelayMarker {
    pending: Vec<u8>,
    done: bool,
}

impl RelayMarker {
    fn new() -> Self {
        Self { pending: Vec::new(), done: false }
    }

    /// 返回此刻可以写给本机服务的字节；请求头还没凑齐时返回空。
    fn push(&mut self, data: Vec<u8>) -> Vec<u8> {
        const MARKER: &[u8] = b"\r\nX-Dirwise-Relay: 1";
        const LIMIT: usize = 64 * 1024;
        if self.done {
            return data;
        }
        self.pending.extend_from_slice(&data);
        let Some(pos) = self.pending.windows(4).position(|window| window == b"\r\n\r\n") else {
            if self.pending.len() <= LIMIT {
                return Vec::new();
            }
            self.done = true;
            return std::mem::take(&mut self.pending);
        };
        let mut out = Vec::with_capacity(self.pending.len() + MARKER.len());
        out.extend_from_slice(&self.pending[..pos]);
        out.extend_from_slice(MARKER);
        out.extend_from_slice(&self.pending[pos..]);
        self.pending = Vec::new();
        self.done = true;
        out
    }
}

async fn open_stream(
    stream_id: u32,
    port: u16,
    ws_tx: mpsc::UnboundedSender<Message>,
    streams: Arc<AsyncMutex<HashMap<u32, mpsc::UnboundedSender<Vec<u8>>>>>,
) {
    let tcp = match TcpStream::connect(("127.0.0.1", port)).await {
        Ok(tcp) => tcp,
        Err(err) => {
            let payload = json!({
                "t": "error",
                "s": stream_id,
                "msg": format!("无法连接本机远程服务：{}", err),
            })
            .to_string();
            let _ = ws_tx.send(Message::Text(payload.into()));
            return;
        }
    };
    let _ = tcp.set_nodelay(true);
    let (mut reader, mut writer) = tcp.into_split();
    let (data_tx, mut data_rx) = mpsc::unbounded_channel::<Vec<u8>>();
    streams.lock().await.insert(stream_id, data_tx.clone());
    drop(data_tx);

    tauri::async_runtime::spawn(async move {
        let mut marker = RelayMarker::new();
        while let Some(data) = data_rx.recv().await {
            let data = marker.push(data);
            if data.is_empty() {
                continue;
            }
            if writer.write_all(&data).await.is_err() {
                break;
            }
        }
        let _ = writer.shutdown().await;
    });

    let open_ok = json!({"t": "open-ok", "s": stream_id}).to_string();
    if ws_tx.send(Message::Text(open_ok.into())).is_err() {
        streams.lock().await.remove(&stream_id);
        return;
    }

    let reader_tx = ws_tx.clone();
    let reader_streams = streams.clone();
    tauri::async_runtime::spawn(async move {
        let mut buffer = vec![0u8; 32 * 1024];
        loop {
            match reader.read(&mut buffer).await {
                Ok(0) => break,
                Ok(n) => {
                    let mut frame = Vec::with_capacity(4 + n);
                    frame.extend_from_slice(&stream_id.to_be_bytes());
                    frame.extend_from_slice(&buffer[..n]);
                    if reader_tx.send(Message::Binary(frame.into())).is_err() {
                        break;
                    }
                }
                Err(_) => break,
            }
        }
        reader_streams.lock().await.remove(&stream_id);
        let close = json!({"t": "close", "s": stream_id}).to_string();
        let _ = reader_tx.send(Message::Text(close.into()));
    });
}

/* ------------------------------- Tauri API ------------------------------- */

#[tauri::command]
pub async fn relay_status(state: State<'_, RelayState>) -> Result<RelayStatus, String> {
    Ok(relay_status_of(&state))
}

#[tauri::command]
pub async fn relay_set_enabled(
    app: AppHandle,
    state: State<'_, RelayState>,
    enabled: bool,
) -> Result<RelayStatus, String> {
    if enabled && state.snapshot().relay_url.trim().is_empty() {
        return Err("请先填写中转服务器地址。".into());
    }
    state.config.write().unwrap().enabled = enabled;
    if let Err(err) = state.save() {
        return Err(err);
    }
    if enabled {
        start_relay(app.clone(), &state).await?;
    } else {
        stop_relay(&state).await;
    }
    Ok(relay_status_of(&state))
}

#[tauri::command]
pub async fn relay_set_device_name(
    app: AppHandle,
    state: State<'_, RelayState>,
    name: String,
) -> Result<RelayStatus, String> {
    let name = clean_device_name(&name);
    state.config.write().unwrap().device_name = name;
    if let Err(err) = state.save() {
        return Err(err);
    }
    if state.snapshot().enabled {
        start_relay(app.clone(), &state).await?;
    }
    Ok(relay_status_of(&state))
}

#[tauri::command]
pub async fn relay_set_relay_url(
    app: AppHandle,
    state: State<'_, RelayState>,
    url: String,
    password: String,
) -> Result<RelayStatus, String> {
    let url = clean_relay_url(&url)?;
    {
        let mut config = state.config.write().unwrap();
        config.relay_url = url;
        config.password = password.trim().to_string();
    }
    if let Err(err) = state.save() {
        return Err(err);
    }
    if state.snapshot().enabled {
        start_relay(app.clone(), &state).await?;
    }
    Ok(relay_status_of(&state))
}

#[tauri::command]
pub async fn relay_devices(state: State<'_, RelayState>) -> Result<Vec<RelayDevice>, String> {
    let base = state.snapshot().relay_url;
    if base.trim().is_empty() {
        return Err("请先填写中转服务器地址。".into());
    }
    let devices = fetch_devices(&base, &state.relay_password()).await?;
    state.cache_devices(&devices);
    Ok(devices)
}

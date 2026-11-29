//! Vzdálený přístup z prohlížeče.
//!
//! Dirwise spustí malý HTTP server (jen na 127.0.0.1, nebo na LAN, pokud to
//! uživatel zapne) a nabídne responzivní webové rozhraní. Na veřejný internet
//! se dostane přes HTTPS reverzní proxy na uživatelově serveru (Caddy/Nginx),
//! případně přes frp tunel — aplikace sama žádný veřejný port neotevírá.
//!
//! Bezpečnostní model: přístup chrání náhodný token (32 znaků, 192 bitů).
//! Server smí číst jen z uživatelem povolených kořenů; každá cesta se před
//! použitím canonicalizuje, takže "..", junction ani symlink ven neprojdou.
//! Token se ukládá do %APPDATA%\com.krystof2ops.finderwin\remote-access.json.

use std::collections::HashSet;
use std::net::UdpSocket;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, RwLock};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};

use crate::remote_server;

const DEFAULT_PORT: u16 = 47821;

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct RemoteConfig {
    #[serde(default)]
    pub enabled: bool,
    #[serde(default = "default_port")]
    pub port: u16,
    #[serde(default)]
    pub token: String,
    #[serde(default)]
    pub roots: Vec<String>,
    /// Povolit přímý přístup z LAN (0.0.0.0). Pro reverzní proxy na stejném
    /// počítači stačí 127.0.0.1, proto je výchozí false.
    #[serde(default)]
    pub allow_lan: bool,
    /// Volitelná veřejná adresa, kterou uživatel uvidí a zkopíruje.
    #[serde(default)]
    pub public_url: String,
}

fn default_port() -> u16 {
    DEFAULT_PORT
}

impl Default for RemoteConfig {
    fn default() -> Self {
        RemoteConfig {
            enabled: false,
            port: DEFAULT_PORT,
            token: String::new(),
            roots: default_roots(),
            allow_lan: false,
            public_url: String::new(),
        }
    }
}

#[derive(Clone, Serialize)]
pub(crate) struct RemoteRoot {
    pub path: String,
    /// Prázdné u standardních složek — popisek složí frontend podle \`id\`.
    pub label: String,
    /// "drive" | "home" | "desktop" | "documents" | "downloads" |
    /// "pictures" | "music" | "videos" | "custom"
    pub kind: String,
    pub id: Option<String>,
    pub letter: Option<char>,
    pub total_bytes: Option<u64>,
    pub free_bytes: Option<u64>,
    pub enabled: bool,
    pub missing: bool,
}

#[derive(Serialize)]
pub(crate) struct RemoteStatus {
    pub enabled: bool,
    pub running: bool,
    pub port: u16,
    pub allow_lan: bool,
    pub public_url: String,
    pub token: String,
    pub roots: Vec<RemoteRoot>,
    pub urls: Vec<String>,
    pub error: Option<String>,
    pub version: String,
}

struct ServerHandle {
    shutdown: tokio::sync::oneshot::Sender<()>,
    task: tauri::async_runtime::JoinHandle<()>,
}

pub struct RemoteAccessState {
    pub(crate) config: Arc<RwLock<RemoteConfig>>,
    config_path: PathBuf,
    server: Mutex<Option<ServerHandle>>,
    start_error: Mutex<Option<String>>,
    start_lock: tokio::sync::Mutex<()>,
}

impl RemoteAccessState {
    pub fn new(app: &AppHandle) -> Self {
        let dir = app
            .path()
            .app_data_dir()
            .unwrap_or_else(|_| dirs::data_dir().unwrap_or_else(|| PathBuf::from(".")).join("com.krystof2ops.finderwin"));
        let config_path = dir.join("remote-access.json");
        let config = load_config(&config_path);
        RemoteAccessState {
            config: Arc::new(RwLock::new(config)),
            config_path,
            server: Mutex::new(None),
            start_error: Mutex::new(None),
            start_lock: tokio::sync::Mutex::new(()),
        }
    }

    fn snapshot(&self) -> RemoteConfig {
        self.config.read().unwrap().clone()
    }

    /// 中转连接要用本机远程服务的端口和令牌。启用中转意味着也启用远程服务；
    /// 这里顺带把配置写回去，重启应用后仍能恢复。
    pub(crate) async fn relay_endpoint(&self) -> Result<(u16, String), String> {
        self.config.write().unwrap().enabled = true;
        self.save()?;
        self.start_server().await?;
        let port = actual_port(self);
        let token = self.snapshot().token;
        Ok((port, token))
    }

    fn save(&self) -> Result<(), String> {
        save_config(&self.config_path, &self.snapshot())
    }

    fn set_error(&self, message: Option<String>) {
        *self.start_error.lock().unwrap() = message;
    }

    /// Spustí server, pokud je v konfiguraci zapnutý. Volá se při startu aplikace.
    pub async fn boot(&self) {
        if self.config.read().unwrap().enabled && self.server.lock().unwrap().is_none() {
            if let Err(err) = self.start_server().await {
                self.set_error(Some(err));
            }
        }
    }

    async fn start_server(&self) -> Result<(), String> {
        // Dvě souběžná volání (start aplikace + dialog) nesmí otevřít dva sockety.
        let _guard = self.start_lock.lock().await;
        if self.server.lock().unwrap().is_some() {
            return Ok(());
        }

        let config = self.snapshot();
        if !config.enabled {
            return Ok(());
        }
        if config.roots.is_empty() {
            return Err("请先选择至少一个要共享的文件夹。".into());
        }

        let bind = if config.allow_lan { "0.0.0.0" } else { "127.0.0.1" };
        let addr = format!("{}:{}", bind, config.port);
        let listener = tokio::net::TcpListener::bind(&addr)
            .await
            .map_err(|err| format!("无法打开端口 {}：{}", config.port, err))?;
        let port = listener
            .local_addr()
            .map_err(|err| format!("服务器地址不可用：{}", err))?
            .port();

        let http_state = remote_server::HttpState {
            config: self.config.clone(),
            version: env!("CARGO_PKG_VERSION"),
        };
        let router = remote_server::router(http_state);
        let (shutdown, wait) = tokio::sync::oneshot::channel();
        let task = tauri::async_runtime::spawn(async move {
            let _ = axum::serve(
                listener,
                router.into_make_service_with_connect_info::<std::net::SocketAddr>(),
            )
                .with_graceful_shutdown(async {
                    let _ = wait.await;
                })
                .await;
        });

        *self.server.lock().unwrap() = Some(ServerHandle { shutdown, task });
        self.set_error(None);
        // Port z konfigurace se mohl změnit na 0 (nepoužíváme), ale pro jistotu
        // si uložíme skutečný port, kdyby přišel z konfigurace.
        if self.config.read().unwrap().port != port {
            self.config.write().unwrap().port = port;
        }
        Ok(())
    }

    async fn stop_server(&self) {
        let handle = self.server.lock().unwrap().take();
        if let Some(handle) = handle {
            let ServerHandle { shutdown, task } = handle;
            let _ = shutdown.send(());
            task.abort();
            // Uvolnění portu je asynchronní; malá pauza brání okamžitému
            // restartu na stejném portu (Změna portu / LAN přepínač).
            tokio::time::sleep(Duration::from_millis(180)).await;
        }
    }

    async fn restart_if_running(&self) {
        if self.server.lock().unwrap().is_some() {
            self.stop_server().await;
            if let Err(err) = self.start_server().await {
                self.set_error(Some(err));
            }
        }
    }
}

fn load_config(path: &Path) -> RemoteConfig {
    let mut config = match std::fs::read(path) {
        Ok(bytes) => serde_json::from_slice::<RemoteConfig>(&bytes).unwrap_or_else(|_| {
            // Poškozený soubor nezhodíme — zálohujeme ho a začneme znovu.
            let _ = std::fs::rename(path, path.with_extension("json.bad"));
            RemoteConfig::default()
        }),
        Err(_) => RemoteConfig::default(),
    };

    let mut changed = false;
    if config.token.len() < 24 {
        config.token = new_token();
        changed = true;
    }
    if config.port < 1024 {
        config.port = DEFAULT_PORT;
        changed = true;
    }
    if config.roots.is_empty() {
        config.roots = default_roots();
        changed = true;
    }
    config.public_url = clean_public_url(&config.public_url);
    if changed {
        let _ = save_config(path, &config);
    }
    config
}

fn save_config(path: &Path, config: &RemoteConfig) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|err| format!("无法保存设置：{}", err))?;
    }
    let json = serde_json::to_vec_pretty(config).map_err(|err| format!("无法保存设置：{}", err))?;
    let temp = path.with_extension("json.tmp");
    std::fs::write(&temp, json).map_err(|err| format!("无法保存设置：{}", err))?;
    // Windows nepřepíše existující soubor přes rename.
    let _ = std::fs::remove_file(path);
    std::fs::rename(&temp, path).map_err(|err| format!("无法保存设置：{}", err))
}

fn new_token() -> String {
    use base64::Engine;
    let mut bytes = [0u8; 24];
    if getrandom::getrandom(&mut bytes).is_err() {
        // Nouzová varianta: systémový čas a číslo procesu. Není to kryptograficky
        // silné, ale stane se to jen když selže OS RNG.
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|value| value.as_nanos())
            .unwrap_or(0);
        let mix = now as u64 ^ (std::process::id() as u64).rotate_left(17);
        for (index, byte) in bytes.iter_mut().enumerate() {
            *byte = (mix.rotate_left((index as u32) * 7) & 0xff) as u8;
        }
    }
    base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(bytes)
}

/// Kořeny, které jdou zapsat do konfigurace: existující složky, bez duplicit.
fn canonical_roots(paths: &[String]) -> Result<Vec<String>, String> {
    let mut seen = HashSet::new();
    let mut roots = Vec::new();
    for raw in paths {
        let path = win_path(raw);
        let canonical = std::fs::canonicalize(&path)
            .map_err(|_| format!("文件夹不存在或无法访问：{}", raw))?;
        if !canonical.is_dir() {
            return Err(format!("不是文件夹：{}", raw));
        }
        let display = display_path(&canonical);
        let key = display.to_lowercase();
        if seen.insert(key) {
            roots.push(display);
        }
    }
    if roots.is_empty() {
        return Err("必须保留至少一个共享文件夹。".into());
    }
    Ok(roots)
}

fn default_roots() -> Vec<String> {
    let mut roots: Vec<String> = crate::drive_favorites()
        .into_iter()
        .filter(|drive| matches!(drive.kind, Some("local") | Some("usb")))
        .map(|drive| drive.path)
        .collect();
    if roots.is_empty() {
        if let Some(home) = dirs::home_dir() {
            roots.push(home.to_string_lossy().to_string());
        }
    }
    roots
}

/// Cesta z prohlížeče může mít dopředná lomítka; na Windows je sjednotíme.
pub(crate) fn win_path(raw: &str) -> PathBuf {
    let cleaned = if cfg!(windows) { raw.replace('/', "\\") } else { raw.to_string() };
    PathBuf::from(cleaned)
}

/// Canonicalizovaná cesta bez prefixu \\?\ pro zobrazení v prohlížeči.
pub(crate) fn display_path(path: &Path) -> String {
    let text = path.to_string_lossy();
    if let Some(rest) = text.strip_prefix(r"\\?\UNC\") {
        format!(r"\\{}", rest)
    } else if let Some(rest) = text.strip_prefix(r"\\?\") {
        rest.to_string()
    } else {
        text.to_string()
    }
}

pub(crate) fn normalize_key(path: &Path) -> String {
    let mut text = display_path(path).replace('/', "\\").to_lowercase();
    while text.len() > 3 && text.ends_with('\\') {
        text.pop();
    }
    text
}

/// Je canonicalizovaná cesta uvnitř některého povoleného kořene?
pub(crate) fn allowed(config: &RemoteConfig, path: &Path) -> bool {
    let target = normalize_key(path);
    config.roots.iter().any(|root| {
        let Ok(canonical) = std::fs::canonicalize(win_path(root)) else { return false };
        let mut base = normalize_key(&canonical);
        if base.ends_with('\\') {
            base.pop();
        }
        target == base || target.starts_with(&format!("{}\\", base))
    })
}

pub(crate) fn canonical_dir(raw: &str) -> Option<PathBuf> {
    let canonical = std::fs::canonicalize(win_path(raw)).ok()?;
    canonical.is_dir().then_some(canonical)
}

pub(crate) fn canonical_file(raw: &str) -> Option<PathBuf> {
    let canonical = std::fs::canonicalize(win_path(raw)).ok()?;
    canonical.is_file().then_some(canonical)
}

/// Je cesta rovnou jednomu z povolených kořenů? Mazat/renamovat kořen
/// vzdálenému uživateli nedovolíme.
pub(crate) fn is_root(config: &RemoteConfig, path: &Path) -> bool {
    let target = normalize_key(path);
    config.roots.iter().any(|root| {
        std::fs::canonicalize(win_path(root))
            .map(|canonical| normalize_key(&canonical) == target)
            .unwrap_or(false)
    })
}

/// Kandidáti pro zaškrtávací seznam v dialogu Vzdálený přístup.
pub(crate) fn root_candidates(config: &RemoteConfig) -> Vec<RemoteRoot> {
    let enabled: HashSet<String> = config
        .roots
        .iter()
        .filter_map(|root| std::fs::canonicalize(win_path(root)).ok())
        .map(|root| normalize_key(&root))
        .collect();

    let mut roots: Vec<RemoteRoot> = Vec::new();
    let mut seen = HashSet::new();

    let mut push = |path: PathBuf,
                    label: String,
                    kind: &str,
                    id: Option<&str>,
                    letter: Option<char>,
                    total_bytes: Option<u64>,
                    free_bytes: Option<u64>| {
        let canonical = std::fs::canonicalize(&path).ok();
        let Some(canonical) = canonical else { return };
        let key = normalize_key(&canonical);
        if !seen.insert(key.clone()) {
            return;
        }
        roots.push(RemoteRoot {
            path: display_path(&canonical),
            label,
            kind: kind.to_string(),
            id: id.map(str::to_string),
            letter,
            total_bytes,
            free_bytes,
            enabled: enabled.contains(&key),
            missing: false,
        });
    };

    // Disky první: jsou to nejčastější kořeny a v seznamu musí být vidět
    // i s aktuálním zaškrtnutím, aniž by je překryly složky profilu.
    for drive in crate::drive_favorites() {
        if !matches!(drive.kind, Some("local") | Some("usb")) {
            continue;
        }
        let Some(letter) = drive.letter else { continue };
        let path = win_path(&drive.path);
        push(
            path,
            drive.label.clone().unwrap_or_default(),
            "drive",
            None,
            Some(letter),
            drive.total_bytes,
            drive.free_bytes,
        );
    }
    if let Some(home) = dirs::home_dir() {
        push(home, String::new(), "home", Some("home"), None, None, None);
    }
    for (id, kind, path) in quick_dirs() {
        push(path, String::new(), kind, Some(id), None, None, None);
    }

    // Vlastní složky, které nejsou mezi standardními ani disky.
    for raw in &config.roots {
        let path = win_path(raw);
        let canonical = std::fs::canonicalize(&path).ok();
        let key = canonical.as_ref().map(|path| normalize_key(path));
        if key.as_ref().is_some_and(|key| seen.contains(key)) {
            continue;
        }
        let label = path
            .file_name()
            .map(|name| name.to_string_lossy().to_string())
            .unwrap_or_else(|| display_path(&path));
        let missing = canonical.is_none();
        let display = canonical.as_ref().map(|path| display_path(path)).unwrap_or_else(|| raw.clone());
        let key = key.unwrap_or_else(|| raw.to_lowercase());
        seen.insert(key.clone());
        roots.push(RemoteRoot {
            path: display,
            label,
            kind: "custom".into(),
            id: None,
            letter: None,
            total_bytes: None,
            free_bytes: None,
            enabled: true,
            missing,
        });
        let _ = key;
    }

    roots
}

fn quick_dirs() -> Vec<(&'static str, &'static str, PathBuf)> {
    let mut dirs = Vec::new();
    if let Some(path) = dirs::desktop_dir() {
        dirs.push(("desktop", "desktop", path));
    }
    if let Some(path) = dirs::document_dir() {
        dirs.push(("documents", "documents", path));
    }
    if let Some(path) = dirs::download_dir() {
        dirs.push(("downloads", "downloads", path));
    }
    if let Some(path) = dirs::picture_dir() {
        dirs.push(("pictures", "pictures", path));
    }
    if let Some(path) = dirs::audio_dir() {
        dirs.push(("music", "music", path));
    }
    if let Some(path) = dirs::video_dir() {
        dirs.push(("videos", "videos", path));
    }
    dirs
}

#[derive(Clone, Serialize)]
pub(crate) struct QuickLink {
    pub id: &'static str,
    pub path: String,
}

pub(crate) fn quick_links(config: &RemoteConfig) -> Vec<QuickLink> {
    quick_dirs()
        .into_iter()
        .filter_map(|(id, _, path)| {
            let canonical = std::fs::canonicalize(path).ok()?;
            allowed(config, &canonical).then(|| QuickLink { id, path: display_path(&canonical) })
        })
        .collect()
}

#[derive(Serialize)]
pub(crate) struct Crumb {
    pub name: String,
    pub path: String,
}

pub(crate) fn crumbs(path: &Path) -> Vec<Crumb> {
    let mut items: Vec<Crumb> = path
        .ancestors()
        .filter_map(|ancestor| {
            let display = display_path(ancestor);
            if display.is_empty() || display.starts_with(r"\\?\") {
                return None;
            }
            let name = ancestor
                .file_name()
                .map(|name| name.to_string_lossy().to_string())
                .unwrap_or_else(|| display.trim_end_matches('\\').to_string());
            Some(Crumb { name, path: display })
        })
        .collect();
    items.reverse();
    items
}

pub(crate) fn clean_public_url(raw: &str) -> String {
    raw.trim().trim_end_matches('/').to_string()
}

fn lan_ip() -> Option<String> {
    // UDP connect nic neposílá — jen donutí systém vybrat rozhraní s routou.
    let socket = UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("8.8.8.8:80").ok()?;
    Some(socket.local_addr().ok()?.ip().to_string())
}

fn urls(config: &RemoteConfig, running: bool, actual_port: u16) -> Vec<String> {
    let port = if running { actual_port } else { config.port };
    let mut urls = vec![format!("http://127.0.0.1:{}", port)];
    if config.allow_lan {
        if let Some(ip) = lan_ip() {
            if ip != "127.0.0.1" {
                urls.push(format!("http://{}:{}", ip, port));
            }
        }
    }
    urls
}

fn actual_port(state: &RemoteAccessState) -> u16 {
    // Port z bind je stejný jako konfigurace; server ho nepotřebuje zvlášť.
    state.snapshot().port
}

async fn build_status(state: &RemoteAccessState) -> RemoteStatus {
    let config = state.snapshot();
    let (running, port) = {
        let server = state.server.lock().unwrap();
        (server.is_some(), actual_port(state))
    };
    let candidates_config = config.clone();
    let roots = tokio::task::spawn_blocking(move || root_candidates(&candidates_config))
        .await
        .unwrap_or_default();
    let error = state.start_error.lock().unwrap().clone();
    RemoteStatus {
        enabled: config.enabled,
        running,
        port,
        allow_lan: config.allow_lan,
        public_url: config.public_url.clone(),
        token: config.token.clone(),
        roots,
        urls: urls(&config, running, port),
        error,
        version: env!("CARGO_PKG_VERSION").to_string(),
    }
}

/* ------------------------------- Tauri API ------------------------------- */

#[tauri::command]
pub async fn remote_access_status(state: State<'_, RemoteAccessState>) -> Result<RemoteStatus, String> {
    Ok(build_status(&state).await)
}

#[tauri::command]
pub async fn remote_access_ensure(state: State<'_, RemoteAccessState>) -> Result<RemoteStatus, String> {
    let enabled = state.config.read().unwrap().enabled;
    let running = state.server.lock().unwrap().is_some();
    if enabled && !running {
        if let Err(err) = state.start_server().await {
            state.set_error(Some(err));
        }
    } else if !enabled && running {
        state.stop_server().await;
    }
    Ok(build_status(&state).await)
}

#[tauri::command]
pub async fn remote_access_set_enabled(
    state: State<'_, RemoteAccessState>,
    enabled: bool,
) -> Result<RemoteStatus, String> {
    state.config.write().unwrap().enabled = enabled;
    if let Err(err) = state.save() {
        return Err(err);
    }
    if enabled {
        if let Err(err) = state.start_server().await {
            state.set_error(Some(err));
        }
    } else {
        state.stop_server().await;
    }
    Ok(build_status(&state).await)
}

#[tauri::command]
pub async fn remote_access_set_port(
    state: State<'_, RemoteAccessState>,
    port: u16,
) -> Result<RemoteStatus, String> {
    if port < 1024 {
        return Err("端口必须为 1024 或更高。".into());
    }
    state.config.write().unwrap().port = port;
    if let Err(err) = state.save() {
        return Err(err);
    }
    state.restart_if_running().await;
    Ok(build_status(&state).await)
}

#[tauri::command]
pub async fn remote_access_set_lan(
    state: State<'_, RemoteAccessState>,
    allow_lan: bool,
) -> Result<RemoteStatus, String> {
    state.config.write().unwrap().allow_lan = allow_lan;
    if let Err(err) = state.save() {
        return Err(err);
    }
    state.restart_if_running().await;
    Ok(build_status(&state).await)
}

#[tauri::command]
pub async fn remote_access_set_public_url(
    state: State<'_, RemoteAccessState>,
    public_url: String,
) -> Result<RemoteStatus, String> {
    let cleaned = clean_public_url(&public_url);
    if !cleaned.is_empty()
        && !cleaned.starts_with("https://")
        && !cleaned.starts_with("http://")
    {
        return Err("公开地址必须以 https:// 或 http:// 开头。".into());
    }
    state.config.write().unwrap().public_url = cleaned;
    if let Err(err) = state.save() {
        return Err(err);
    }
    Ok(build_status(&state).await)
}

#[tauri::command]
pub async fn remote_access_set_roots(
    state: State<'_, RemoteAccessState>,
    paths: Vec<String>,
) -> Result<RemoteStatus, String> {
    let roots = canonical_roots(&paths)?;
    state.config.write().unwrap().roots = roots;
    if let Err(err) = state.save() {
        return Err(err);
    }
    Ok(build_status(&state).await)
}

#[tauri::command]
pub async fn remote_access_regenerate_token(state: State<'_, RemoteAccessState>) -> Result<RemoteStatus, String> {
    state.config.write().unwrap().token = new_token();
    if let Err(err) = state.save() {
        return Err(err);
    }
    Ok(build_status(&state).await)
}

/// Adresa, kterou smí dialog otevřít: některá z vlastních URL nebo veřejná
/// adresa (případně s tokenem v hashi pro přihlášení jedním kliknutím).
fn url_matches(base: &str, url: &str) -> bool {
    url == base || url.starts_with(&format!("{}#", base))
}

#[tauri::command]
pub async fn remote_access_open_url(state: State<'_, RemoteAccessState>, url: String) -> Result<(), String> {
    let config = state.snapshot();
    let running = state.server.lock().unwrap().is_some();
    let mut allowed = urls(&config, running, config.port)
        .iter()
        .any(|base| url_matches(base, &url));
    if !allowed && !config.public_url.is_empty() {
        allowed = url_matches(&config.public_url, &url);
    }
    if !allowed {
        return Err("Starfold 不会打开这个地址。".into());
    }
    opener::open_browser(&url).map_err(|err| format!("无法打开浏览器：{}", err))
}

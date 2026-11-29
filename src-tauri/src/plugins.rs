//! 插件（Pluginy）：应用数据目录里的 JS 文件，启动时由前端动态加载。
//!
//! 一个插件是一个目录 plugins/<id>/，里面有 main.js（ES 模块，导出
//! activate(host)）和 plugin.json（清单）。开发时直接把目录放进去，
//! 在插件对话框里点「重新加载」即可；分发时打包成单个 .js，第一行带清单：
//!
//!    // dirwise-plugin: {"id":"sample","name":"示例","version":"1.0.0"}
//!
//! 开关状态存在 plugins/enabled.json，前端读 plugin_source 后用 blob URL
//! 导入。内置插件从可执行文件里释放一次，之后以磁盘上的副本为准。
//! 清单里的 api 字段是要求的宿主 API 版本，高于 HOST_API 的插件不加载；
//! 插件目录里还会放一份 PLUGINS.md 开发文档和可直接改的示例插件。

use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::{AppError, CmdResult};

/// 内置插件（远程连接）的清单和代码。代码由 npm run plugins 生成。
const BUILTIN_ID: &str = "remote";
const BUILTIN_META: &str = include_str!("../../plugins/remote/plugin.json");
const BUILTIN_CODE: &str = include_str!("../../plugins-dist/remote.js");

/// 当前插件 API 版本。清单里 api 更高的插件不加载。
const HOST_API: u32 = 1;

/// 「创建示例插件」写出来的示例（源码在 plugins/example/）。
const EXAMPLE_ID: &str = "example-hello";
const EXAMPLE_META: &str = include_str!("../../plugins/example/plugin.json");
const EXAMPLE_CODE: &str = include_str!("../../plugins/example/main.js");

/// 随应用带到插件目录的开发文档。
const PLUGIN_DOCS: &str = include_str!("../../docs/plugins.md");

/// 清单首行前缀。
const MANIFEST_PREFIX: &str = "// dirwise-plugin:";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PluginMeta {
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub version: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub author: String,
    /// 要求的宿主 API 版本；老清单没有这个字段，按 1 处理。
    #[serde(default = "default_api")]
    pub api: u32,
}

fn default_api() -> u32 {
    1
}

#[derive(Debug, Clone, Serialize)]
pub struct PluginInfo {
    id: String,
    name: String,
    version: String,
    description: String,
    author: String,
    api: u32,
    /// api 不高于当前宿主时为 true；false 的插件不能启用。
    compatible: bool,
    enabled: bool,
    builtin: bool,
}

#[derive(Default, Serialize, Deserialize)]
struct EnabledFile {
    #[serde(default)]
    enabled: Vec<String>,
    /// 用户亲手删掉的内置插件：不再自动补回来，直到在插件对话框里点「恢复」。
    #[serde(default)]
    removed: Vec<String>,
}

fn data_dir(app: &AppHandle) -> PathBuf {
    app.path().app_data_dir().unwrap_or_else(|_| {
        dirs::data_dir()
            .unwrap_or_else(|| PathBuf::from("."))
            .join("com.krystof2ops.finderwin")
    })
}

fn plugins_dir(app: &AppHandle) -> PathBuf {
    data_dir(app).join("plugins")
}

/// ID 插件同时是目录名，只允许安全字符，避免跳出 plugins 目录。
fn valid_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 64
        && id.chars().next().is_some_and(|c| c.is_ascii_alphanumeric())
        && id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

fn load_state(dir: &Path) -> EnabledFile {
    if let Ok(text) = fs::read_to_string(dir.join("enabled.json")) {
        if let Ok(parsed) = serde_json::from_str::<EnabledFile>(&text) {
            return parsed;
        }
    }
    // 第一次启动：内置插件默认开启。
    let mut file = EnabledFile::default();
    file.enabled.push(BUILTIN_ID.to_string());
    let _ = save_state(dir, &file);
    file
}

fn save_state(dir: &Path, state: &EnabledFile) -> std::io::Result<()> {
    fs::create_dir_all(dir)?;
    fs::write(
        dir.join("enabled.json"),
        serde_json::to_string_pretty(state).unwrap_or_else(|_| "{}".to_string()),
    )
}

fn load_enabled(dir: &Path) -> BTreeSet<String> {
    load_state(dir).enabled.into_iter().collect()
}

/// 内置插件随应用一起更新：第一次启动时释放到磁盘，之后清单版本变了就
/// 换成新副本（用户自己的插件不受影响；内置插件是随应用分发的界面，必须
/// 和后端的命令参数保持一致）。用户删了也会再补一份。
fn ensure_builtin(dir: &Path, removed: &BTreeSet<String>) {
    // 用户自己删掉的内置插件不再补回来。
    if removed.contains(BUILTIN_ID) {
        return;
    }
    let folder = dir.join(BUILTIN_ID);
    let wanted = serde_json::from_str::<PluginMeta>(BUILTIN_META)
        .map(|meta| meta.version)
        .unwrap_or_default();
    let installed = read_meta(&folder).map(|meta| meta.version).unwrap_or_default();
    let present = folder.join("plugin.json").is_file() && folder.join("main.js").is_file();
    if present && installed == wanted {
        return;
    }
    if fs::create_dir_all(&folder).is_err() {
        return;
    }
    let _ = fs::write(folder.join("plugin.json"), BUILTIN_META);
    let _ = fs::write(folder.join("main.js"), BUILTIN_CODE);
}

/// 把开发文档放一份到插件目录（用户删了下次再补）。
fn ensure_docs(dir: &Path) {
    let path = dir.join("PLUGINS.md");
    if path.is_file() {
        return;
    }
    let _ = fs::create_dir_all(dir);
    let _ = fs::write(path, PLUGIN_DOCS);
}

/// 示例插件：只在不存在时写入，不覆盖用户改过的副本。
fn ensure_example(dir: &Path) {
    let folder = dir.join(EXAMPLE_ID);
    if folder.is_dir() {
        return;
    }
    if fs::create_dir_all(&folder).is_err() {
        return;
    }
    let _ = fs::write(folder.join("plugin.json"), EXAMPLE_META);
    let _ = fs::write(folder.join("main.js"), EXAMPLE_CODE);
}

fn read_meta(folder: &Path) -> Option<PluginMeta> {
    let text = fs::read_to_string(folder.join("plugin.json")).ok()?;
    let mut meta: PluginMeta = serde_json::from_str(&text).ok()?;
    if !valid_id(&meta.id) {
        return None;
    }
    if meta.name.trim().is_empty() {
        meta.name = meta.id.clone();
    }
    Some(meta)
}

fn info(meta: PluginMeta, enabled: bool) -> PluginInfo {
    PluginInfo {
        builtin: meta.id == BUILTIN_ID,
        compatible: meta.api <= HOST_API,
        enabled,
        api: meta.api,
        id: meta.id,
        name: meta.name,
        version: meta.version,
        description: meta.description,
        author: meta.author,
    }
}

/// 所有已安装的插件；无效目录直接跳过。
#[tauri::command(async)]
pub fn plugins_list(app: AppHandle) -> CmdResult<Vec<PluginInfo>> {
    let dir = plugins_dir(&app);
    let _ = fs::create_dir_all(&dir);
    let state = load_state(&dir);
    ensure_builtin(&dir, &state.removed.iter().cloned().collect());
    ensure_docs(&dir);
    let enabled: BTreeSet<String> = state.enabled.iter().cloned().collect();

    let mut list = Vec::new();
    let Ok(entries) = fs::read_dir(&dir) else {
        return Ok(list);
    };
    for entry in entries.flatten() {
        if !entry.file_type().map(|kind| kind.is_dir()).unwrap_or(false) {
            continue;
        }
        if let Some(meta) = read_meta(&entry.path()) {
            let is_enabled = enabled.contains(&meta.id);
            list.push(info(meta, is_enabled));
        }
    }
    list.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(list)
}

/// 插件代码，供前端 import()。
#[tauri::command(async)]
pub fn plugin_source(app: AppHandle, id: String) -> CmdResult<String> {
    if !valid_id(&id) {
        return Err(AppError::new("error.pluginId"));
    }
    let folder = plugins_dir(&app).join(&id);
    let code = fs::read_to_string(folder.join("main.js"))
        .map_err(|_| AppError::new("error.pluginMissing"))?;
    let api = read_meta(&folder)
        .map(|meta| meta.api)
        .or_else(|| parse_manifest(&code).map(|meta| meta.api))
        .unwrap_or(1);
    if api > HOST_API {
        return Err(api_error(api));
    }
    Ok(code)
}

/// 插件要求的 API 比宿主新：告诉用户是哪个版本。
fn api_error(need: u32) -> AppError {
    AppError::new("error.pluginApi")
        .arg("need", u64::from(need))
        .arg("have", u64::from(HOST_API))
}

#[tauri::command(async)]
pub fn plugin_set_enabled(app: AppHandle, id: String, enabled: bool) -> CmdResult<()> {
    if !valid_id(&id) {
        return Err(AppError::new("error.pluginId"));
    }
    let dir = plugins_dir(&app);
    let mut state = load_state(&dir);
    let mut set: BTreeSet<String> = state.enabled.drain(..).collect();
    if enabled {
        set.insert(id);
    } else {
        set.remove(&id);
    }
    state.enabled = set.into_iter().collect();
    save_state(&dir, &state).map_err(AppError::raw)?;
    Ok(())
}

/// 安装一个 .js 文件（首行是 dirwise-plugin 清单）。
#[tauri::command(async)]
pub fn plugin_install(app: AppHandle, path: String) -> CmdResult<PluginInfo> {
    let text = fs::read_to_string(&path).map_err(|err| AppError::at(path.clone(), AppError::raw(err)))?;
    let meta = parse_manifest(&text).ok_or_else(|| AppError::new("error.pluginManifest"))?;
    if !valid_id(&meta.id) {
        return Err(AppError::new("error.pluginId"));
    }
    if meta.id == BUILTIN_ID {
        return Err(AppError::new("error.pluginBuiltin"));
    }
    if meta.api > HOST_API {
        return Err(api_error(meta.api));
    }

    let dir = plugins_dir(&app);
    let folder = dir.join(&meta.id);
    fs::create_dir_all(&folder).map_err(AppError::raw)?;
    fs::write(folder.join("main.js"), &text).map_err(AppError::raw)?;
    fs::write(
        folder.join("plugin.json"),
        serde_json::to_string_pretty(&meta).unwrap_or_else(|_| "{}".to_string()),
    )
    .map_err(AppError::raw)?;

    let mut state = load_state(&dir);
    // 重新安装等于把「删过」的记录清掉。
    state.removed.retain(|item| item != &meta.id);
    let mut set: BTreeSet<String> = state.enabled.drain(..).collect();
    set.insert(meta.id.clone());
    state.enabled = set.into_iter().collect();
    let _ = save_state(&dir, &state);

    Ok(info(meta, true))
}

/// 从第一行解析清单。
fn parse_manifest(text: &str) -> Option<PluginMeta> {
    let line = text.lines().next()?.trim_start();
    let json = line.strip_prefix(MANIFEST_PREFIX)?.trim();
    let mut meta: PluginMeta = serde_json::from_str(json).ok()?;
    if meta.name.trim().is_empty() {
        meta.name = meta.id.clone();
    }
    Some(meta)
}

#[tauri::command(async)]
pub fn plugin_remove(app: AppHandle, id: String) -> CmdResult<()> {
    if !valid_id(&id) {
        return Err(AppError::new("error.pluginId"));
    }
    let dir = plugins_dir(&app);
    let folder = dir.join(&id);
    if !folder.is_dir() {
        return Err(AppError::new("error.pluginMissing"));
    }
    fs::remove_dir_all(&folder).map_err(AppError::raw)?;
    let mut state = load_state(&dir);
    let mut set: BTreeSet<String> = state.enabled.drain(..).collect();
    set.remove(&id);
    state.enabled = set.into_iter().collect();
    // 内置插件记一笔，下次启动不再自动释放；普通插件不需要记录。
    if id == BUILTIN_ID && !state.removed.iter().any(|item| item == &id) {
        state.removed.push(id);
    }
    let _ = save_state(&dir, &state);
    Ok(())
}

/// 把删掉的内置插件恢复回来并开启。
#[tauri::command(async)]
pub fn plugin_restore_builtin(app: AppHandle) -> CmdResult<PluginInfo> {
    let dir = plugins_dir(&app);
    let _ = fs::create_dir_all(&dir);
    let mut state = load_state(&dir);
    state.removed.retain(|item| item != BUILTIN_ID);
    ensure_builtin(&dir, &BTreeSet::new());
    let mut set: BTreeSet<String> = state.enabled.drain(..).collect();
    set.insert(BUILTIN_ID.to_string());
    state.enabled = set.into_iter().collect();
    save_state(&dir, &state).map_err(AppError::raw)?;
    let folder = dir.join(BUILTIN_ID);
    let meta = read_meta(&folder).ok_or_else(|| AppError::new("error.pluginMissing"))?;
    Ok(info(meta, true))
}

#[tauri::command(async)]
pub fn plugins_open_dir(app: AppHandle) -> CmdResult<()> {
    let dir = plugins_dir(&app);
    let _ = fs::create_dir_all(&dir);
    opener::open(&dir).map_err(AppError::raw)?;
    Ok(())
}

/// 插件目录的绝对路径，插件对话框里显示出来，方便开发者找。
#[tauri::command(async)]
pub fn plugins_dir_path(app: AppHandle) -> CmdResult<String> {
    let dir = plugins_dir(&app);
    let _ = fs::create_dir_all(&dir);
    Ok(dir.to_string_lossy().to_string())
}

/// 「创建示例插件」：写一份带注释、可以直接改的示例，返回它的信息。
#[tauri::command(async)]
pub fn plugin_create_example(app: AppHandle) -> CmdResult<PluginInfo> {
    let dir = plugins_dir(&app);
    let _ = fs::create_dir_all(&dir);
    ensure_docs(&dir);
    ensure_example(&dir);
    let folder = dir.join(EXAMPLE_ID);
    let meta = read_meta(&folder).ok_or_else(|| AppError::new("error.pluginMissing"))?;
    let enabled = load_enabled(&dir).contains(EXAMPLE_ID);
    Ok(info(meta, enabled))
}

/// 用系统默认程序打开插件开发文档。
#[tauri::command(async)]
pub fn plugins_open_docs(app: AppHandle) -> CmdResult<()> {
    let dir = plugins_dir(&app);
    let _ = fs::create_dir_all(&dir);
    ensure_docs(&dir);
    opener::open(dir.join("PLUGINS.md")).map_err(AppError::raw)?;
    Ok(())
}

/// 系统文件选择框选 .js；null = 用户取消。
#[tauri::command(async)]
pub fn plugin_pick_file() -> CmdResult<Option<String>> {
    #[cfg(windows)]
    {
        pick_file().map_err(AppError::raw)
    }
    #[cfg(not(windows))]
    {
        Ok(None)
    }
}

#[cfg(windows)]
fn pick_file() -> Result<Option<String>, String> {
    use windows::core::{w, PWSTR};
    use windows::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_INPROC_SERVER,
        COINIT_APARTMENTTHREADED,
    };
    use windows::Win32::UI::Shell::Common::COMDLG_FILTERSPEC;
    use windows::Win32::UI::Shell::{
        FileOpenDialog, IFileOpenDialog, IShellItem, SIGDN_FILESYSPATH,
    };

    let init = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED) };
    // RPC_E_CHANGED_MODE 时别的线程已经初始化过 COM，对话框照样能用，
    // 只是不能再 CoUninitialize。
    let uninit = init.is_ok();

    let result = (|| -> Result<Option<String>, String> {
        unsafe {
            let dialog: IFileOpenDialog =
                CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER)
                    .map_err(|err| err.message())?;
            let filters = [COMDLG_FILTERSPEC {
                pszName: w!("Starfold plugin (*.js)"),
                pszSpec: w!("*.js"),
            }];
            dialog.SetFileTypes(&filters).map_err(|err| err.message())?;
            dialog
                .SetTitle(w!("Select a Starfold plugin"))
                .map_err(|err| err.message())?;
            if let Err(err) = dialog.Show(None) {
                // 用户按了取消：ERROR_CANCELLED。
                if err.code().0 == 0x8007_04C7u32 as i32 {
                    return Ok(None);
                }
                return Err(err.message());
            }
            let item: IShellItem = dialog.GetResult().map_err(|err| err.message())?;
            let name: PWSTR = item
                .GetDisplayName(SIGDN_FILESYSPATH)
                .map_err(|err| err.message())?;
            let text = name.to_string().map_err(|err| err.to_string());
            CoTaskMemFree(Some(name.0 as *const std::ffi::c_void));
            text.map(Some)
        }
    })();

    if uninit {
        unsafe { CoUninitialize() };
    }
    result
}

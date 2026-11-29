//! Volba Dirwise jako výchozího správce souborů.
//!
//! Vše zůstává v HKEY_CURRENT_USER, takže se nic neptá na správce (UAC) a
//! změna platí jen pro přihlášeného uživatele. Před první změnou se původní
//! hodnoty uloží do JSON souboru v AppData; vypnutí je z něj vrátí přesně.
//! Stejný mechanismus používá Files (SetFilesAsDefault.reg).

use std::ffi::{OsStr, OsString};
use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use windows::core::PCWSTR;
use windows::Win32::Foundation::{ERROR_FILE_NOT_FOUND, ERROR_SUCCESS};
use windows::Win32::System::Registry::{
    RegCloseKey, RegCreateKeyExW, RegDeleteTreeW, RegDeleteValueW, RegOpenKeyExW,
    RegQueryValueExW, RegSetValueExW, HKEY, HKEY_CURRENT_USER, KEY_READ, KEY_WRITE,
    REG_OPTION_NON_VOLATILE, REG_SZ, REG_VALUE_TYPE,
};

use crate::{AppError, CmdResult};

const FOLDER_OPEN: &str = r"Software\Classes\Folder\shell\open\command";
const FOLDER_EXPLORE: &str = r"Software\Classes\Folder\shell\explore\command";
const WIN_E: &str = r"Software\Classes\CLSID\{52205fd8-5dfb-447d-801a-d0b52f2e83e1}\shell\opennewwindow\command";
const TARGETS: [&str; 3] = [FOLDER_OPEN, FOLDER_EXPLORE, WIN_E];
const VALUES: [&str; 2] = ["", "DelegateExecute"];

#[derive(Debug, Clone, Serialize)]
pub struct DefaultManagerStatus {
    /// Otevírání složek (dvojklik i „Otevřít") míří do Dirwise.
    pub folder_open: bool,
    /// Win+E otevře Dirwise (registrová hodnota).
    pub win_e: bool,
    /// Win+E je právě zachytávané hookem, dokud aplikace běží.
    pub win_e_hook: bool,
    /// Obě předchozí, tedy stav, který UI ukazuje jako zapnuto.
    pub enabled: bool,
    /// Existuje záloha původních hodnot, takže vypnutí je bezpečné.
    pub managed: bool,
    pub exe: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct SavedValue {
    name: String,
    present: bool,
    kind: u32,
    data: Vec<u8>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct SavedKey {
    path: String,
    existed: bool,
    values: Vec<SavedValue>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct Backup {
    version: u32,
    exe: String,
    keys: Vec<SavedKey>,
}

fn to_wide(value: &str) -> Vec<u16> {
    value.encode_utf16().chain(std::iter::once(0)).collect()
}

fn reg_error(code: u32) -> AppError {
    AppError::new("error.registry").arg("detail", format!("0x{code:08X}"))
}

fn backup_path() -> Option<PathBuf> {
    dirs::data_dir().map(|dir| dir.join("com.krystof2ops.finderwin").join("default-file-manager.json"))
}

fn current_exe() -> String {
    std::env::current_exe()
        .map(|path| path.to_string_lossy().into_owned())
        .unwrap_or_default()
}

fn open_key(path: &str, access: windows::Win32::System::Registry::REG_SAM_FLAGS) -> Result<HKEY, u32> {
    let wide = to_wide(path);
    let mut key = HKEY::default();
    let status = unsafe {
        RegOpenKeyExW(HKEY_CURRENT_USER, PCWSTR(wide.as_ptr()), None, access, &mut key)
    };
    if status == ERROR_SUCCESS {
        Ok(key)
    } else {
        Err(status.0)
    }
}

fn create_key(path: &str) -> Result<HKEY, u32> {
    let wide = to_wide(path);
    let mut key = HKEY::default();
    let status = unsafe {
        RegCreateKeyExW(
            HKEY_CURRENT_USER,
            PCWSTR(wide.as_ptr()),
            None,
            PCWSTR::null(),
            REG_OPTION_NON_VOLATILE,
            KEY_READ | KEY_WRITE,
            None,
            &mut key,
            None,
        )
    };
    if status == ERROR_SUCCESS {
        Ok(key)
    } else {
        Err(status.0)
    }
}

fn close_key(key: HKEY) {
    let _ = unsafe { RegCloseKey(key) };
}

fn key_exists(path: &str) -> Result<bool, u32> {
    match open_key(path, KEY_READ) {
        Ok(key) => {
            close_key(key);
            Ok(true)
        }
        Err(code) if code == ERROR_FILE_NOT_FOUND.0 => Ok(false),
        Err(code) => Err(code),
    }
}

fn read_value(key: HKEY, name: &str) -> Result<Option<(u32, Vec<u8>)>, u32> {
    let wide = to_wide(name);
    let mut kind = REG_VALUE_TYPE(0);
    let mut size = 0u32;
    let status = unsafe {
        RegQueryValueExW(
            key,
            PCWSTR(wide.as_ptr()),
            None,
            Some(&mut kind),
            None,
            Some(&mut size),
        )
    };
    if status == ERROR_FILE_NOT_FOUND {
        return Ok(None);
    }
    if status != ERROR_SUCCESS {
        return Err(status.0);
    }
    if size == 0 {
        return Ok(Some((kind.0, Vec::new())));
    }

    let mut data = vec![0u8; size as usize];
    let mut actual = size;
    let status = unsafe {
        RegQueryValueExW(
            key,
            PCWSTR(wide.as_ptr()),
            None,
            Some(&mut kind),
            Some(data.as_mut_ptr()),
            Some(&mut actual),
        )
    };
    if status != ERROR_SUCCESS {
        return Err(status.0);
    }
    data.truncate(actual as usize);
    Ok(Some((kind.0, data)))
}

fn read_key_value(path: &str, name: &str) -> Result<Option<(u32, Vec<u8>)>, u32> {
    let key = match open_key(path, KEY_READ) {
        Ok(key) => key,
        Err(code) if code == ERROR_FILE_NOT_FOUND.0 => return Ok(None),
        Err(code) => return Err(code),
    };
    let result = read_value(key, name);
    close_key(key);
    result
}

fn write_raw(key: HKEY, name: &str, kind: REG_VALUE_TYPE, data: &[u8]) -> Result<(), u32> {
    let wide = to_wide(name);
    let status = unsafe {
        RegSetValueExW(
            key,
            PCWSTR(wide.as_ptr()),
            None,
            kind,
            Some(data),
        )
    };
    if status == ERROR_SUCCESS {
        Ok(())
    } else {
        Err(status.0)
    }
}

fn write_string(key: HKEY, name: &str, value: &str) -> Result<(), u32> {
    let mut data = Vec::with_capacity((value.len() + 1) * 2);
    for unit in value.encode_utf16().chain(std::iter::once(0)) {
        data.extend_from_slice(&unit.to_le_bytes());
    }
    write_raw(key, name, REG_SZ, &data)
}

fn delete_value(key: HKEY, name: &str) -> Result<(), u32> {
    let wide = to_wide(name);
    let status = unsafe { RegDeleteValueW(key, PCWSTR(wide.as_ptr())) };
    if status == ERROR_SUCCESS || status == ERROR_FILE_NOT_FOUND {
        Ok(())
    } else {
        Err(status.0)
    }
}

fn delete_tree(path: &str) -> Result<(), u32> {
    let wide = to_wide(path);
    let status = unsafe { RegDeleteTreeW(HKEY_CURRENT_USER, PCWSTR(wide.as_ptr())) };
    if status == ERROR_SUCCESS || status == ERROR_FILE_NOT_FOUND {
        Ok(())
    } else {
        Err(status.0)
    }
}

fn decode_string(data: &[u8]) -> String {
    let mut units = Vec::with_capacity(data.len() / 2);
    for chunk in data.chunks_exact(2) {
        units.push(u16::from_le_bytes([chunk[0], chunk[1]]));
    }
    while units.last() == Some(&0) {
        units.pop();
    }
    String::from_utf16_lossy(&units)
}

fn command_value(path: &str) -> Option<String> {
    match read_key_value(path, "") {
        Ok(Some((_, data))) => Some(decode_string(&data)),
        _ => None,
    }
}

fn delegate_is_empty(path: &str) -> bool {
    match read_key_value(path, "DelegateExecute") {
        Ok(Some((_, data))) => decode_string(&data).is_empty(),
        _ => false,
    }
}

fn expected_folder(exe: &str) -> String {
    format!("\"{exe}\" \"%1\"")
}

fn expected_win_e(exe: &str) -> String {
    format!("\"{exe}\"")
}

fn same_command(actual: Option<String>, expected: &str) -> bool {
    actual
        .map(|value| value.trim().eq_ignore_ascii_case(expected))
        .unwrap_or(false)
}

fn folder_open_is_ours(exe: &str) -> bool {
    let expected = expected_folder(exe);
    same_command(command_value(FOLDER_OPEN), &expected)
        && delegate_is_empty(FOLDER_OPEN)
        && same_command(command_value(FOLDER_EXPLORE), &expected)
        && delegate_is_empty(FOLDER_EXPLORE)
}

fn win_e_is_ours(exe: &str) -> bool {
    let expected = expected_win_e(exe);
    same_command(command_value(WIN_E), &expected) && delegate_is_empty(WIN_E)
}

fn set_command(path: &str, command: &str) -> Result<(), u32> {
    let key = create_key(path)?;
    let result = (|| {
        write_string(key, "", command)?;
        write_string(key, "DelegateExecute", "")?;
        Ok(())
    })();
    close_key(key);
    result
}

fn capture(exe: &str) -> Result<Backup, u32> {
    let mut keys = Vec::with_capacity(TARGETS.len());
    for path in TARGETS {
        let existed = key_exists(path)?;
        let mut values = Vec::with_capacity(VALUES.len());
        if existed {
            let key = open_key(path, KEY_READ)?;
            let mut read_error = None;
            for name in VALUES {
                match read_value(key, name) {
                    Ok(Some((kind, data))) => values.push(SavedValue {
                        name: name.to_string(),
                        present: true,
                        kind,
                        data,
                    }),
                    Ok(None) => values.push(SavedValue {
                        name: name.to_string(),
                        present: false,
                        kind: REG_SZ.0,
                        data: Vec::new(),
                    }),
                    Err(code) => {
                        read_error = Some(code);
                        break;
                    }
                }
            }
            close_key(key);
            if let Some(code) = read_error {
                return Err(code);
            }
        } else {
            for name in VALUES {
                values.push(SavedValue {
                    name: name.to_string(),
                    present: false,
                    kind: REG_SZ.0,
                    data: Vec::new(),
                });
            }
        }
        keys.push(SavedKey { path: path.to_string(), existed, values });
    }
    Ok(Backup { version: 1, exe: exe.to_string(), keys })
}

fn restore(backup: &Backup) -> Result<(), u32> {
    for saved in &backup.keys {
        if !saved.existed {
            delete_tree(&saved.path)?;
            continue;
        }

        let key = create_key(&saved.path)?;
        let mut first_error = None;
        for value in &saved.values {
            let result = if value.present {
                write_raw(key, &value.name, REG_VALUE_TYPE(value.kind), &value.data)
            } else {
                delete_value(key, &value.name)
            };
            if let Err(code) = result {
                if first_error.is_none() {
                    first_error = Some(code);
                }
            }
        }
        close_key(key);
        if let Some(code) = first_error {
            return Err(code);
        }
    }
    Ok(())
}

fn save_backup(backup: &Backup) -> CmdResult<()> {
    let path = backup_path().ok_or_else(|| AppError::raw("AppData directory is not available"))?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|err| AppError::raw(err))?;
    }
    let bytes = serde_json::to_vec_pretty(backup).map_err(|err| AppError::raw(err))?;
    let temp = path.with_extension("json.tmp");
    fs::write(&temp, bytes).map_err(|err| AppError::raw(err))?;
    let _ = fs::remove_file(&path);
    fs::rename(&temp, &path).map_err(|err| AppError::raw(err))?;
    Ok(())
}

fn load_backup() -> CmdResult<Option<Backup>> {
    let path = match backup_path() {
        Some(path) => path,
        None => return Ok(None),
    };
    let bytes = match fs::read(&path) {
        Ok(bytes) => bytes,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(err) => return Err(AppError::raw(err)),
    };
    let backup = serde_json::from_slice::<Backup>(&bytes).map_err(|err| AppError::raw(err))?;
    if backup.version != 1 {
        return Err(AppError::raw("Unknown default file manager backup version"));
    }
    Ok(Some(backup))
}

fn discard_backup() {
    if let Some(path) = backup_path() {
        let _ = fs::remove_file(path);
    }
}

fn remove_ours(exe: &str) -> CmdResult<()> {
    let folder = expected_folder(exe);
    let win_e = expected_win_e(exe);
    for (path, expected) in [(FOLDER_OPEN, &folder), (FOLDER_EXPLORE, &folder), (WIN_E, &win_e)] {
        if command_value(path).map(|value| value.trim().eq_ignore_ascii_case(expected)).unwrap_or(false) {
            delete_tree(path).map_err(reg_error)?;
        }
    }
    Ok(())
}

pub fn status() -> DefaultManagerStatus {
    let exe = current_exe();
    let folder_open = folder_open_is_ours(&exe);
    let win_e = win_e_is_ours(&exe);
    DefaultManagerStatus {
        enabled: folder_open && win_e,
        folder_open,
        win_e,
        win_e_hook: crate::win_e::is_active(),
        managed: backup_path().map(|path| path.exists()).unwrap_or(false),
        exe,
    }
}

pub fn enable() -> CmdResult<DefaultManagerStatus> {
    let exe = current_exe();
    if exe.is_empty() {
        return Err(AppError::raw("Executable path is not available"));
    }

    let backup = match load_backup()? {
        Some(backup) => backup,
        None => {
            let backup = capture(&exe).map_err(reg_error)?;
            save_backup(&backup)?;
            backup
        }
    };

    let folder = expected_folder(&exe);
    let win_e = expected_win_e(&exe);
    let result = (|| -> Result<(), u32> {
        set_command(FOLDER_OPEN, &folder)?;
        set_command(FOLDER_EXPLORE, &folder)?;
        set_command(WIN_E, &win_e)?;
        Ok(())
    })();

    if let Err(code) = result {
        let _ = restore(&backup);
        return Err(reg_error(code));
    }
    crate::win_e::set_enabled(None, true);
    Ok(status())
}

pub fn disable() -> CmdResult<DefaultManagerStatus> {
    match load_backup()? {
        Some(backup) => {
            restore(&backup).map_err(reg_error)?;
            discard_backup();
        }
        None => remove_ours(&current_exe())?,
    }
    crate::win_e::set_enabled(None, false);
    Ok(status())
}

/// Tichý režim pro odinstalátor: vrátí Průzkumník a nic neotevírá.
pub fn unset_silently() {
    let _ = disable();
}

/// První existující složka z argumentů. Průzkumník předává cestu k otevřené
/// složce jako první argument; cokoli přepínačového ignorujeme.
pub fn startup_directory(args: &[OsString]) -> Option<String> {
    for arg in args {
        let raw = arg.to_string_lossy();
        if raw.starts_with('-') {
            continue;
        }
        if let Some(path) = existing_directory(arg) {
            return Some(path);
        }
    }
    None
}

/// Průzkumník vkládá %1 do uvozovek. Pokud cesta končí zpětným lomítkem
/// (kořen disku nebo složka zadaná s ním), Windows pokládá závěrečnou uvozovku
/// za escapovanou a předá argument s uvozovkou na konci, například C:".
/// Zkusíme proto i cestu bez této uvozovky.
fn existing_directory(arg: &OsStr) -> Option<String> {
    let path = PathBuf::from(arg);
    if path.is_dir() {
        return Some(path.to_string_lossy().into_owned());
    }

    let raw = arg.to_string_lossy();
    let stripped = raw.strip_suffix('"')?;
    if stripped.is_empty() {
        return None;
    }
    let with_slash = PathBuf::from(format!("{stripped}\\"));
    if with_slash.is_dir() {
        return Some(with_slash.to_string_lossy().into_owned());
    }
    let plain = PathBuf::from(stripped);
    plain.is_dir().then(|| plain.to_string_lossy().into_owned())
}

pub fn unset_requested(args: &[OsString]) -> bool {
    args.iter().any(|arg| arg.to_string_lossy() == "--unset-default-file-manager")
}

#[tauri::command]
pub fn default_file_manager_status() -> DefaultManagerStatus {
    status()
}

#[tauri::command]
pub fn set_default_file_manager(enabled: bool) -> CmdResult<DefaultManagerStatus> {
    if enabled {
        enable()
    } else {
        disable()
    }
}

//! Převzetí Win+E za běhu aplikace.
//!
//! Windows 11 26300 (KB5132061) a novější ignorují registrovou asociaci
//! Win+E a otevírají Průzkumník. Dokud Dirwise běží, zachytíme proto Win+E
//! nízkourovňovým hookem a aktivujeme vlastní okno. Po zavření aplikace
//! hook zmizí a Win+E se vrátí Průzkumníku.

use std::sync::atomic::{AtomicBool, AtomicU32, AtomicUsize, Ordering};
use std::sync::OnceLock;
use std::time::{Duration, Instant};

use tauri::Manager;
use windows::Win32::Foundation::{HINSTANCE, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_E, VK_LWIN, VK_RWIN};
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, DispatchMessageW, GetMessageW, PostThreadMessageW, SetWindowsHookExW,
    TranslateMessage, UnhookWindowsHookEx, HHOOK, KBDLLHOOKSTRUCT, MSG, WH_KEYBOARD_LL,
    WM_KEYDOWN, WM_SYSKEYDOWN,
};

static ENABLED: AtomicBool = AtomicBool::new(false);
static READY: AtomicBool = AtomicBool::new(false);
static STARTED: AtomicBool = AtomicBool::new(false);
static APP: OnceLock<tauri::AppHandle> = OnceLock::new();
static HOOK: AtomicUsize = AtomicUsize::new(0);
static THREAD_ID: AtomicU32 = AtomicU32::new(0);
static LAST_REFRESH: AtomicU32 = AtomicU32::new(0);

const WM_REFRESH_HOOK: u32 = 0x8000 + 1;

/// Stav pro UI: hook je nainstalovaný a právě zapnutý.
pub fn is_active() -> bool {
    ENABLED.load(Ordering::SeqCst) && READY.load(Ordering::SeqCst)
}

/// Zapne/vypne zachytávání. App handle se ukládá při prvním volání (start aplikace).
pub fn set_enabled(app: Option<tauri::AppHandle>, enabled: bool) {
    if let Some(app) = app {
        let _ = APP.set(app);
    }
    ENABLED.store(enabled, Ordering::SeqCst);

    if !enabled {
        return;
    }

    if !STARTED.swap(true, Ordering::SeqCst) {
        std::thread::spawn(run_hook);
    }

    // Commands vracejí stav hned; chvilku počkej, ať UI neukáže vypnuto.
    for _ in 0..100 {
        if READY.load(Ordering::SeqCst) {
            break;
        }
        std::thread::sleep(Duration::from_millis(5));
    }
}

/// Přehodí hook na konec řetězu. Windows 11 má vlastní hook, který Win+E
/// zpracuje dřív, než se dostane k nám; po přeinstalování jsme první.
pub fn refresh() {
    if !ENABLED.load(Ordering::SeqCst) || !READY.load(Ordering::SeqCst) {
        return;
    }
    // Focus může přijít v dávce; přehazovat hook při každé události nemá smysl.
    static START: OnceLock<Instant> = OnceLock::new();
    let now = START.get_or_init(Instant::now).elapsed().as_millis() as u32;
    let last = LAST_REFRESH.load(Ordering::SeqCst);
    if now.wrapping_sub(last) < 500 {
        return;
    }
    LAST_REFRESH.store(now, Ordering::SeqCst);
    let thread_id = THREAD_ID.load(Ordering::SeqCst);
    if thread_id != 0 {
        unsafe {
            let _ = PostThreadMessageW(thread_id, WM_REFRESH_HOOK, WPARAM(0), LPARAM(0));
        }
    }
}

fn run_hook() {
    unsafe {
        let module = match GetModuleHandleW(None) {
            Ok(module) => module,
            Err(err) => {
                eprintln!("Win+E hook: GetModuleHandleW failed: {err}");
                STARTED.store(false, Ordering::SeqCst);
                return;
            }
        };

        let hook = match SetWindowsHookExW(
            WH_KEYBOARD_LL,
            Some(hook_proc),
            Some(HINSTANCE(module.0)),
            0,
        ) {
            Ok(hook) => hook,
            Err(err) => {
                eprintln!("Win+E hook: SetWindowsHookExW failed: {err}");
                STARTED.store(false, Ordering::SeqCst);
                return;
            }
        };
        HOOK.store(hook.0 as usize, Ordering::SeqCst);
        THREAD_ID.store(GetCurrentThreadId(), Ordering::SeqCst);

        READY.store(true, Ordering::SeqCst);
        let mut msg = MSG::default();
        loop {
            let result = GetMessageW(&mut msg, None, 0, 0).0;
            if result <= 0 {
                break;
            }
            if msg.message == WM_REFRESH_HOOK {
                let old = HHOOK(HOOK.swap(0, Ordering::SeqCst) as *mut _);
                let _ = UnhookWindowsHookEx(old);
                match SetWindowsHookExW(
                    WH_KEYBOARD_LL,
                    Some(hook_proc),
                    Some(HINSTANCE(module.0)),
                    0,
                ) {
                    Ok(new_hook) => {
                        HOOK.store(new_hook.0 as usize, Ordering::SeqCst);
                        READY.store(true, Ordering::SeqCst);
                    }
                    Err(err) => {
                        eprintln!("Win+E hook: refresh failed: {err}");
                        READY.store(false, Ordering::SeqCst);
                    }
                }
                continue;
            }
            let _ = TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }

        let _ = UnhookWindowsHookEx(HHOOK(HOOK.swap(0, Ordering::SeqCst) as *mut _));
    }

    READY.store(false, Ordering::SeqCst);
    STARTED.store(false, Ordering::SeqCst);
}

unsafe extern "system" fn hook_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code >= 0 && ENABLED.load(Ordering::Relaxed) {
        let message = wparam.0 as u32;
        if message == WM_KEYDOWN || message == WM_SYSKEYDOWN {
            let info = &*(lparam.0 as *const KBDLLHOOKSTRUCT);
            if info.vkCode == VK_E.0 as u32 {
                let win_down = GetAsyncKeyState(VK_LWIN.0 as i32) < 0
                    || GetAsyncKeyState(VK_RWIN.0 as i32) < 0;
                if win_down {
                    focus_main();
                    // Spolknout Win+E; Explorer se tak vůbec nespustí.
                    return LRESULT(1);
                }
            }
        }
    }

    CallNextHookEx(None, code, wparam, lparam)
}

fn focus_main() {
    if let Some(app) = APP.get() {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
}

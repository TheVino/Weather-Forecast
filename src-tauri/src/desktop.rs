//! Win+D (show desktop) leaves the always-on-bottom widget covered by the desktop
//! (foreground class Progman/WorkerW). While the desktop is foreground, lift the
//! widget to topmost; drop it back to bottom as soon as anything else is foreground.
//! Never focuses a window.
use std::sync::atomic::{AtomicBool, Ordering};
use std::{thread, time::Duration};
use tauri::{AppHandle, Manager, WebviewWindow};
use windows::Win32::Foundation::HWND;
use windows::Win32::UI::WindowsAndMessaging::{
  GetClassNameW, GetForegroundWindow, GetWindowThreadProcessId, SetWindowPos, HWND_TOPMOST,
  SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOOWNERZORDER, SWP_NOSIZE,
};

/// Once the widget has been clicked or dragged it becomes the owner of the thread's hidden
/// "Default IME" window. From then on Windows silently ignores tao's HWND_TOPMOST, which also
/// moves owned windows, and the widget stays under the desktop after Win+D. Raise it again
/// without the owner z-order step. Queued on the main thread so it runs after tao has cleared
/// ALWAYS_ON_BOTTOM (otherwise tao's WM_WINDOWPOSCHANGING forces HWND_BOTTOM).
fn raise_topmost(w: &WebviewWindow) {
  let Ok(hwnd) = w.hwnd() else { return };
  let raw = hwnd.0 as isize; // HWND is not Send
  let _ = w.run_on_main_thread(move || unsafe {
    let _ = SetWindowPos(
      HWND(raw as _),
      Some(HWND_TOPMOST),
      0,
      0,
      0,
      0,
      SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER,
    );
  });
}

/// Some(true) while the desktop is foreground, Some(false) for any other app, and None for
/// this app's own windows: dragging the widget or opening the city picker after Win+D makes
/// them foreground, and dropping the widget to the bottom then would hide it mid-use.
fn desktop_is_foreground() -> Option<bool> {
  let fg = unsafe { GetForegroundWindow() };
  let mut pid = 0u32;
  unsafe { GetWindowThreadProcessId(fg, Some(&mut pid)) };
  if pid == std::process::id() {
    return None;
  }
  let mut buf = [0u16; 64];
  let n = unsafe { GetClassNameW(fg, &mut buf) };
  Some(matches!(
    String::from_utf16_lossy(&buf[..n.max(0) as usize]).as_str(),
    "Progman" | "WorkerW"
  ))
}

/// Shared with the menu commands: the watcher must know the widget was raised for the menu,
/// or it would never drop it back once another app takes the foreground.
static ON_TOP: AtomicBool = AtomicBool::new(false);
/// True only when the menu, not the desktop, raised the widget.
static MENU_LIFT: AtomicBool = AtomicBool::new(false);

fn raise(w: &WebviewWindow) {
  let _ = w.set_always_on_bottom(false);
  let _ = w.set_always_on_top(true);
  raise_topmost(w);
}

fn lower(w: &WebviewWindow) {
  ON_TOP.store(false, Ordering::Relaxed);
  MENU_LIFT.store(false, Ordering::Relaxed);
  let _ = w.set_always_on_top(false);
  let _ = w.set_always_on_bottom(true);
}

/// Put the widget above every window while its menu is open; the watcher drops it once
/// another app takes the foreground.
pub fn lift_for_menu(w: &WebviewWindow) {
  if !ON_TOP.swap(true, Ordering::Relaxed) {
    MENU_LIFT.store(true, Ordering::Relaxed);
  }
  raise(w);
}

/// The city picker is our own window, so the watcher keeps the state: drop a menu lift here,
/// or the topmost widget would cover the picker. A lift for the desktop stays.
pub fn end_menu_lift(w: &WebviewWindow) {
  if MENU_LIFT.load(Ordering::Relaxed) {
    lower(w);
  }
}

pub fn start(app: AppHandle) {
  thread::spawn(move || {
    let mut was_desktop = false;
    loop {
      thread::sleep(Duration::from_millis(500));
      let Some(w) = app.get_webview_window("widget") else { continue };
      // Safety net if the OS ever minimizes/hides the widget instead.
      if w.is_minimized().unwrap_or(false) {
        let _ = w.unminimize();
      }
      if !w.is_visible().unwrap_or(true) {
        let _ = w.show();
      }
      let Some(desktop) = desktop_is_foreground() else {
        was_desktop = false;
        continue;
      };
      // Raise again each time the desktop comes to the front: Win+D right after a menu lift
      // finds ON_TOP already true.
      if desktop && (!was_desktop || !ON_TOP.load(Ordering::Relaxed)) {
        ON_TOP.store(true, Ordering::Relaxed);
        MENU_LIFT.store(false, Ordering::Relaxed);
        raise(&w);
      } else if !desktop && ON_TOP.load(Ordering::Relaxed) {
        lower(&w);
      }
      was_desktop = desktop;
    }
  });
}

//! Win+D (show desktop) leaves the always-on-bottom widget covered by the desktop
//! (foreground class Progman/WorkerW). While the desktop is foreground, lift the
//! widget to topmost; drop it back to bottom as soon as anything else is foreground.
//! Never focuses a window.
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

pub fn start(app: AppHandle) {
  thread::spawn(move || {
    let mut on_top = false;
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
      let Some(want) = desktop_is_foreground() else { continue };
      if want != on_top {
        on_top = want;
        if want {
          let _ = w.set_always_on_bottom(false);
          let _ = w.set_always_on_top(true);
          raise_topmost(&w);
        } else {
          let _ = w.set_always_on_top(false);
          let _ = w.set_always_on_bottom(true);
        }
      }
    }
  });
}

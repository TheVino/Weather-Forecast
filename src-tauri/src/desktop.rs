//! Win+D (show desktop) leaves the always-on-bottom widget covered by the desktop
//! (foreground class Progman/WorkerW). While the desktop is foreground, lift the
//! widget to topmost; drop it back to bottom as soon as anything else is foreground.
//! Never focuses a window.
use std::{thread, time::Duration};
use tauri::{AppHandle, Manager};
use windows::Win32::UI::WindowsAndMessaging::{GetClassNameW, GetForegroundWindow};

fn desktop_is_foreground() -> bool {
  let mut buf = [0u16; 64];
  let n = unsafe { GetClassNameW(GetForegroundWindow(), &mut buf) };
  matches!(
    String::from_utf16_lossy(&buf[..n.max(0) as usize]).as_str(),
    "Progman" | "WorkerW"
  )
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
      let want = desktop_is_foreground();
      if want != on_top {
        on_top = want;
        if want {
          let _ = w.set_always_on_bottom(false);
          let _ = w.set_always_on_top(true);
        } else {
          let _ = w.set_always_on_top(false);
          let _ = w.set_always_on_bottom(true);
        }
      }
    }
  });
}

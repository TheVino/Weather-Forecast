mod desktop;
mod position;

use tauri::{
  menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
  tray::TrayIconBuilder,
  AppHandle, Emitter, Manager, State, WebviewWindowBuilder, Wry,
};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_window_state::StateFlags;

struct LockItem(CheckMenuItem<Wry>);
/// The tray menu, reused as the widget's right-click menu so check marks never diverge.
struct AppMenu(Menu<Wry>);

/// The settings window is not created at startup (a hidden window still costs a whole
/// WebView2 renderer). Build it from its config on demand, or focus the existing one.
/// Callers must not be a sync command or a menu handler: window creation can deadlock there.
fn show_settings(app: &AppHandle) {
  if let Some(w) = app.get_webview_window("settings") {
    let _ = w.unminimize(); // show() alone leaves a minimized window in the taskbar
    let _ = w.show();
    let _ = w.set_focus();
    return;
  }
  let Some(cfg) = app.config().app.windows.iter().find(|c| c.label == "settings") else { return };
  match WebviewWindowBuilder::from_config(app, cfg).and_then(|b| b.build()) {
    Ok(w) => {
      let _ = w.set_focus();
    }
    Err(e) => log::warn!("cannot create settings window: {e}"),
  }
}

#[tauri::command]
fn sync_lock(locked: bool, item: State<LockItem>) {
  let _ = item.0.set_checked(locked);
}

#[tauri::command]
async fn open_settings(app: AppHandle) {
  show_settings(&app);
}

#[tauri::command]
async fn show_menu(window: tauri::Window, app: AppHandle) {
  if let Some(menu) = app.try_state::<AppMenu>() {
    let _ = window.popup_menu(&menu.0);
  }
}

fn keep_widget_on_screen(app: &AppHandle) {
  let Some(w) = app.get_webview_window("widget") else { return };
  let (Ok(pos), Ok(size), Ok(mons)) = (w.outer_position(), w.outer_size(), w.available_monitors()) else { return };
  let rects: Vec<_> = mons
    .iter()
    .map(|m| (m.position().x, m.position().y, m.size().width, m.size().height))
    .collect();
  if !position::visible_on_any((pos.x, pos.y), (size.width, size.height), &rects) {
    if let Ok(Some(primary)) = w.primary_monitor() {
      let (p, s) = (primary.position(), primary.size());
      let x = p.x + (s.width as i32 - size.width as i32) / 2;
      let y = p.y + (s.height as i32 - size.height as i32) / 2;
      let _ = w.set_position(tauri::PhysicalPosition::new(x, y));
    }
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    // single-instance must be registered first
    .plugin(tauri_plugin_single_instance::init(|_, _, _| {}))
    .plugin(tauri_plugin_autostart::init(
      tauri_plugin_autostart::MacosLauncher::LaunchAgent,
      None,
    ))
    .plugin(
      tauri_plugin_window_state::Builder::default()
        .with_state_flags(StateFlags::POSITION)
        .with_denylist(&["settings"])
        .build(),
    )
    .invoke_handler(tauri::generate_handler![sync_lock, open_settings, show_menu])
    .on_window_event(|window, event| {
      // Alt+F4 / Alt+Space Close must not destroy the widget. Quit uses app.exit(0), which skips this.
      if window.label() == "widget" {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
          api.prevent_close();
        }
      }
    })
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      keep_widget_on_screen(app.handle());
      desktop::start(app.handle().clone());

      let refresh = MenuItem::with_id(app, "refresh", "Atualizar agora", true, None::<&str>)?;
      let city = MenuItem::with_id(app, "city", "Trocar cidade", true, None::<&str>)?;
      let lock = CheckMenuItem::with_id(app, "lock", "Travar posição", true, false, None::<&str>)?;
      let enabled = app.autolaunch().is_enabled().unwrap_or(false);
      let autostart = CheckMenuItem::with_id(app, "autostart", "Iniciar com o Windows", true, enabled, None::<&str>)?;
      let sep = PredefinedMenuItem::separator(app)?;
      let quit = MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?;
      let menu = Menu::with_items(app, &[&refresh, &city, &lock, &autostart, &sep, &quit])?;
      app.manage(LockItem(lock.clone()));
      app.manage(AppMenu(menu.clone()));

      TrayIconBuilder::new()
        .icon(app.default_window_icon().expect("default icon").clone())
        .tooltip("Weather Forecast")
        .menu(&menu)
        .build(app)?;

      // App-wide handler: serves both the tray and the widget's right-click popup.
      let (lock_c, auto_c) = (lock.clone(), autostart.clone());
      app.on_menu_event(move |app, ev| match ev.id().as_ref() {
        "refresh" => {
          let _ = app.emit("refresh-now", ());
        }
        "city" => {
          let app = app.clone();
          tauri::async_runtime::spawn(async move { show_settings(&app) });
        }
        "lock" => {
          let _ = app.emit("lock-toggled", lock_c.is_checked().unwrap_or(false));
        }
        "autostart" => {
          let al = app.autolaunch();
          let res = if auto_c.is_checked().unwrap_or(false) { al.enable() } else { al.disable() };
          if let Err(e) = res {
            log::warn!("autostart change failed: {e}");
            // The menu already toggled itself: put the check mark back in sync with reality.
            let _ = auto_c.set_checked(al.is_enabled().unwrap_or(false));
          }
        }
        "quit" => app.exit(0),
        _ => {}
      });
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}

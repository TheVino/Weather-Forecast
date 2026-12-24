mod desktop;
mod labels;
mod position;

use std::sync::Mutex;
use labels::label;
use tauri::{
  menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu},
  tray::TrayIconBuilder,
  AppHandle, Emitter, Manager, State, WebviewWindowBuilder, Wry,
};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_window_state::StateFlags;

const LANGS: [&str; 2] = ["pt", "en"];
const THEMES: [&str; 3] = ["system", "light", "dark"];

/// Handles to the tray items, so their text and check marks can be changed later.
struct Tray {
  refresh: MenuItem<Wry>,
  city: MenuItem<Wry>,
  lock: CheckMenuItem<Wry>,
  autostart: CheckMenuItem<Wry>,
  language: Submenu<Wry>,
  theme: Submenu<Wry>,
  quit: MenuItem<Wry>,
  /// Same order as `LANGS`.
  langs: [CheckMenuItem<Wry>; 2],
  /// Same order as `THEMES`.
  themes: [CheckMenuItem<Wry>; 3],
  /// Current language, for the settings window title.
  lang: Mutex<&'static str>,
}

/// Applies language and/or theme to the tray. Unknown values are ignored.
fn apply_prefs(app: &AppHandle, lang: Option<&str>, theme: Option<&str>) {
  let tray = app.state::<Tray>();
  if let Some(lang) = LANGS.into_iter().find(|l| Some(*l) == lang) {
    *tray.lang.lock().unwrap() = lang;
    let _ = tray.refresh.set_text(label(lang, "refresh"));
    let _ = tray.city.set_text(label(lang, "city"));
    let _ = tray.lock.set_text(label(lang, "lock"));
    let _ = tray.autostart.set_text(label(lang, "autostart"));
    let _ = tray.language.set_text(label(lang, "language"));
    let _ = tray.theme.set_text(label(lang, "theme"));
    let _ = tray.quit.set_text(label(lang, "quit"));
    for (item, t) in tray.themes.iter().zip(THEMES) {
      let _ = item.set_text(label(lang, &format!("theme_{t}")));
    }
    for (item, l) in tray.langs.iter().zip(LANGS) {
      let _ = item.set_checked(l == lang);
    }
    if let Some(w) = app.get_webview_window("settings") {
      let _ = w.set_title(label(lang, "settings_title"));
    }
  }
  if let Some(theme) = THEMES.into_iter().find(|t| Some(*t) == theme) {
    for (item, t) in tray.themes.iter().zip(THEMES) {
      let _ = item.set_checked(t == theme);
    }
  }
}

/// Turns autostart on or off and returns the real state, keeping the tray check mark in sync.
fn apply_autostart(app: &AppHandle, enabled: bool) -> bool {
  let al = app.autolaunch();
  let res = if enabled { al.enable() } else { al.disable() };
  if let Err(e) = res {
    log::warn!("autostart change failed: {e}");
  }
  let real = al.is_enabled().unwrap_or(false);
  let _ = app.state::<Tray>().autostart.set_checked(real);
  real
}

/// The settings window is not created at startup (a hidden window still costs a whole
/// WebView2 renderer). Build it from its config on demand, or focus the existing one.
/// Callers must not be a sync command or a menu handler: window creation can deadlock there.
fn show_settings(app: &AppHandle) {
  if let Some(w) = app.get_webview_window("widget") {
    desktop::end_menu_lift(&w);
  }
  let title = label(*app.state::<Tray>().lang.lock().unwrap(), "settings_title");
  if let Some(w) = app.get_webview_window("settings") {
    let _ = w.set_title(title);
    let _ = w.unminimize(); // show() alone leaves a minimized window in the taskbar
    let _ = w.show();
    let _ = w.set_focus();
    return;
  }
  let Some(cfg) = app.config().app.windows.iter().find(|c| c.label == "settings") else { return };
  match WebviewWindowBuilder::from_config(app, cfg).and_then(|b| b.build()) {
    Ok(w) => {
      let _ = w.set_title(title);
      let _ = w.set_focus();
    }
    Err(e) => log::warn!("cannot create settings window: {e}"),
  }
}

#[tauri::command]
fn sync_lock(locked: bool, tray: State<Tray>) {
  let _ = tray.lock.set_checked(locked);
}

#[tauri::command]
fn sync_prefs(app: AppHandle, lang: String, theme: String) {
  apply_prefs(&app, Some(&lang), Some(&theme));
}

#[tauri::command]
fn get_autostart(app: AppHandle) -> bool {
  app.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
fn set_autostart(app: AppHandle, enabled: bool) -> bool {
  apply_autostart(&app, enabled)
}

/// The widget sits under other windows; lift it so its right-click menu is not cut off.
#[tauri::command]
fn raise_widget(window: tauri::WebviewWindow) {
  desktop::lift_for_menu(&window);
}

#[tauri::command]
fn quit_app(app: AppHandle) {
  app.exit(0);
}

#[tauri::command]
async fn open_settings(app: AppHandle) {
  show_settings(&app);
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
    .invoke_handler(tauri::generate_handler![sync_lock, open_settings, sync_prefs, get_autostart, set_autostart, raise_widget, quit_app])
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

      // pt and system until the widget sends its first sync_prefs.
      let l = "pt";
      let check = |id: &str, text: &str, on: bool| CheckMenuItem::with_id(app, id, text, true, on, None::<&str>);
      let item = |id: &str| MenuItem::with_id(app, id, label(l, id), true, None::<&str>);
      let refresh = item("refresh")?;
      let city = item("city")?;
      let lock = check("lock", label(l, "lock"), false)?;
      let enabled = app.autolaunch().is_enabled().unwrap_or(false);
      let autostart = check("autostart", label(l, "autostart"), enabled)?;
      // Language names are the same in every language.
      let langs = [check("lang_pt", "Português", true)?, check("lang_en", "English", false)?];
      let themes = [
        check("theme_system", label(l, "theme_system"), true)?,
        check("theme_light", label(l, "theme_light"), false)?,
        check("theme_dark", label(l, "theme_dark"), false)?,
      ];
      let language = Submenu::with_items(app, label(l, "language"), true, &[&langs[0], &langs[1]])?;
      let theme = Submenu::with_items(app, label(l, "theme"), true, &[&themes[0], &themes[1], &themes[2]])?;
      let sep = PredefinedMenuItem::separator(app)?;
      let quit = item("quit")?;
      let menu = Menu::with_items(app, &[&refresh, &city, &lock, &autostart, &language, &theme, &sep, &quit])?;
      let (lock_c, auto_c) = (lock.clone(), autostart.clone());
      app.manage(Tray { refresh, city, lock, autostart, language, theme, quit, langs, themes, lang: Mutex::new(l) });

      TrayIconBuilder::new()
        .icon(app.default_window_icon().expect("default icon").clone())
        .tooltip("Weather Forecast")
        .menu(&menu)
        .build(app)?;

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
          // The menu already toggled itself, so the check mark is the wanted state.
          apply_autostart(app, auto_c.is_checked().unwrap_or(false));
        }
        "quit" => app.exit(0),
        // apply_prefs also restores the check mark when the current choice is clicked again.
        id => {
          if let Some(lang) = id.strip_prefix("lang_") {
            apply_prefs(app, Some(lang), None);
            let _ = app.emit("pref-set", serde_json::json!({ "lang": lang }));
          } else if let Some(theme) = id.strip_prefix("theme_") {
            apply_prefs(app, None, Some(theme));
            let _ = app.emit("pref-set", serde_json::json!({ "theme": theme }));
          }
        }
      });
      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}

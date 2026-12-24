/// Tray and window strings. Same pt/en pairs as the menu keys in src/i18n.ts. Unknown lang: pt.
pub fn label(lang: &str, key: &str) -> &'static str {
  let (pt, en) = match key {
    "refresh" => ("Atualizar agora", "Refresh now"),
    "city" => ("Trocar cidade", "Change city"),
    "lock" => ("Travar posição", "Lock position"),
    "autostart" => ("Iniciar com o Windows", "Start with Windows"),
    "language" => ("Idioma", "Language"),
    "theme" => ("Tema", "Theme"),
    "theme_system" => ("Sistema", "System"),
    "theme_light" => ("Claro", "Light"),
    "theme_dark" => ("Escuro", "Dark"),
    "quit" => ("Sair", "Quit"),
    "settings_title" => ("Weather Forecast - Cidade", "Weather Forecast - City"),
    _ => ("", ""),
  };
  if lang == "en" { en } else { pt }
}

#[cfg(test)]
mod tests {
  use super::label;
  const KEYS: [&str; 11] = ["refresh", "city", "lock", "autostart", "language", "theme", "theme_system", "theme_light", "theme_dark", "quit", "settings_title"];
  #[test]
  fn every_key_has_both_languages() {
    for k in KEYS {
      assert!(!label("pt", k).is_empty() && !label("en", k).is_empty(), "{k}");
    }
    assert_eq!(label("en", "quit"), "Quit");
    assert_eq!(label("pt", "quit"), "Sair");
    assert_eq!(label("xx", "quit"), "Sair");
  }
}

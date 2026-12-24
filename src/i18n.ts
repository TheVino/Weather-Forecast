const pt = {
  noCity: 'Escolha uma cidade no ícone da bandeja',
  offline: 'Sem conexão. Tentando de novo...',
  feelsLike: 'Sensação {t}',
  humidity: 'Umidade {n}%',
  wind: 'Vento {n} km/h',
  highLow: 'Máx {max} Mín {min}',
  rain: 'Chuva {p}',
  updNow: 'atualizado agora',
  updMin: 'atualizado há {n} min',
  updHour: 'atualizado há {n} h',
  updDay: 'atualizado há 1 dia',
  updDays: 'atualizado há {n} dias',
  wxClear: 'Céu limpo',
  wxFew: 'Poucas nuvens',
  wxPartly: 'Parcialmente nublado',
  wxFog: 'Neblina',
  wxDrizzle: 'Garoa',
  wxRain: 'Chuva',
  wxFreezing: 'Chuva congelante',
  wxShowers: 'Pancadas de chuva',
  wxStorm: 'Trovoadas',
  wxHail: 'Trovoadas com granizo',
  wxSnow: 'Neve',
  wxCloudy: 'Nublado',
  menuRefresh: 'Atualizar agora',
  menuCity: 'Trocar cidade',
  menuLock: 'Travar posição',
  menuAutostart: 'Iniciar com o Windows',
  menuLang: 'Idioma',
  menuTheme: 'Tema',
  themeSystem: 'Sistema',
  themeLight: 'Claro',
  themeDark: 'Escuro',
  menuQuit: 'Sair',
  setTitle: 'Escolha sua cidade',
  setCurrent: 'Cidade atual: {name}',
  setPlaceholder: 'Buscar cidade',
  setNoResults: 'Nenhuma cidade encontrada',
  setOffline: 'Sem conexão. Tente de novo.',
};

export type Key = keyof typeof pt;
export type Lang = 'pt' | 'en';

const en: Record<Key, string> = {
  noCity: 'Choose a city from the tray icon',
  offline: 'No connection. Retrying...',
  feelsLike: 'Feels like {t}',
  humidity: 'Humidity {n}%',
  wind: 'Wind {n} km/h',
  highLow: 'High {max} Low {min}',
  rain: 'Rain {p}',
  updNow: 'updated just now',
  updMin: 'updated {n} min ago',
  updHour: 'updated {n} h ago',
  updDay: 'updated 1 day ago',
  updDays: 'updated {n} days ago',
  wxClear: 'Clear sky',
  wxFew: 'Mostly clear',
  wxPartly: 'Partly cloudy',
  wxFog: 'Fog',
  wxDrizzle: 'Drizzle',
  wxRain: 'Rain',
  wxFreezing: 'Freezing rain',
  wxShowers: 'Rain showers',
  wxStorm: 'Thunderstorm',
  wxHail: 'Thunderstorm with hail',
  wxSnow: 'Snow',
  wxCloudy: 'Cloudy',
  menuRefresh: 'Refresh now',
  menuCity: 'Change city',
  menuLock: 'Lock position',
  menuAutostart: 'Start with Windows',
  menuLang: 'Language',
  menuTheme: 'Theme',
  themeSystem: 'System',
  themeLight: 'Light',
  themeDark: 'Dark',
  menuQuit: 'Quit',
  setTitle: 'Choose your city',
  setCurrent: 'Current city: {name}',
  setPlaceholder: 'Search city',
  setNoResults: 'No city found',
  setOffline: 'No connection. Try again.',
};

export const TABLES = { pt, en };

const DAYS: Record<Lang, readonly string[]> = {
  pt: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

let lang: Lang = 'pt';

export const setLang = (l: Lang): void => { lang = l; };
export const getLang = (): Lang => lang;
export const weekdays = (): readonly string[] => DAYS[lang];
export const t = (key: Key, vars: Record<string, string | number> = {}): string =>
  TABLES[lang][key].replace(/\{(\w+)\}/g, (slot, name: string) => String(vars[name] ?? slot));

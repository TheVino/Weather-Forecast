import type { Theme } from '../store/settings';

// 'system' leaves the attribute off so theme.css follows prefers-color-scheme.
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
}

import { getLang, t } from '../i18n'
import { loadCity } from '../store/settings'

// The window title is set from Rust; only page text is handled here.
export function applySettingsText(doc: Document): void {
  doc.documentElement.lang = getLang() === 'pt' ? 'pt-BR' : 'en'
  doc.querySelector('h1')!.textContent = t('setTitle')
  ;(doc.getElementById('q') as HTMLInputElement).placeholder = t('setPlaceholder')
  const city = loadCity()
  doc.getElementById('current')!.textContent = city ? t('setCurrent', { name: city.name }) : ''
}

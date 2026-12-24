import './theme.css'
import './settings.css'
import { emit, listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { searchCities } from '../weather/api'
import { getLang, setLang, t } from '../i18n'
import { loadLang, loadTheme, saveCity } from '../store/settings'
import { EVT_CITY_CHANGED, EVT_PREFS_CHANGED } from '../events'
import { renderResults } from './results'
import { applySettingsText } from './settings-text'
import { applyTheme } from './theme'

const input = document.getElementById('q') as HTMLInputElement
const list = document.getElementById('results')!

// Redraws what the list shows now, so a language change reaches its empty/offline text.
let redraw = (): void => {}

function show(draw: () => void): void {
  redraw = draw
  draw()
}

function usePrefs(): void {
  setLang(loadLang())
  applyTheme(loadTheme())
  applySettingsText(document)
  redraw()
}

let timer: number | undefined
let seq = 0

input.addEventListener('input', () => {
  clearTimeout(timer)
  const q = input.value.trim()
  const mine = ++seq
  timer = window.setTimeout(async () => {
    try {
      const cities = await searchCities(q, getLang())
      if (mine !== seq) return // a newer query superseded this one
      if (q.length < 2) return show(() => list.replaceChildren())
      show(() =>
        renderResults(list, cities, async (city) => {
          saveCity(city)
          await emit(EVT_CITY_CHANGED)
          await getCurrentWindow().close()
        }),
      )
    } catch {
      if (mine === seq) show(() => (list.textContent = t('setOffline')))
    }
  }, 300)
})

// Browser menu only where it helps (copy/paste in the search box); elsewhere it offers Reload/Back.
document.addEventListener('contextmenu', (e) => {
  if (e.target !== input) e.preventDefault()
})

usePrefs()
void listen(EVT_PREFS_CHANGED, usePrefs)
input.focus()

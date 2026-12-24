import './theme.css'
import './settings.css'
import { emit } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { searchCities } from '../weather/api'
import { loadCity, loadLang, saveCity } from '../store/settings'
import { EVT_CITY_CHANGED } from '../events'
import { renderResults } from './results'

const current = document.getElementById('current')!
const input = document.getElementById('q') as HTMLInputElement
const list = document.getElementById('results')!

function showCurrent(): void {
  const c = loadCity()
  current.textContent = c ? `Cidade atual: ${c.name}` : ''
}

let timer: number | undefined
let seq = 0

input.addEventListener('input', () => {
  clearTimeout(timer)
  const q = input.value.trim()
  const mine = ++seq
  timer = window.setTimeout(async () => {
    try {
      const cities = await searchCities(q, loadLang())
      if (mine !== seq) return // a newer query superseded this one
      if (q.length < 2) return list.replaceChildren()
      renderResults(list, cities, async (city) => {
        saveCity(city)
        await emit(EVT_CITY_CHANGED)
        await getCurrentWindow().close()
      })
    } catch {
      if (mine === seq) list.textContent = 'Sem conexão. Tente de novo.'
    }
  }, 300)
})

// Browser menu only where it helps (copy/paste in the search box); elsewhere it offers Reload/Back.
document.addEventListener('contextmenu', (e) => {
  if (e.target !== input) e.preventDefault()
})

showCurrent()
input.focus()

import type { City } from '../weather/types'

export function renderResults(list: HTMLElement, cities: City[], onPick: (c: City) => void): void {
  list.replaceChildren()
  if (cities.length === 0) {
    list.textContent = 'Nenhuma cidade encontrada'
    return
  }
  for (const city of cities) {
    const li = document.createElement('li')
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.textContent = [city.name, city.region, city.country].filter(Boolean).join(', ')
    btn.addEventListener('click', () => onPick(city))
    li.append(btn)
    list.append(li)
  }
}

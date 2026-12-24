import { afterEach, describe, it, expect, vi } from 'vitest'
import { setLang } from '../i18n'
import { renderResults } from './results'
import { applySettingsText } from './settings-text'
import type { City } from '../weather/types'

const c = (name: string): City => ({ name, region: 'Região', country: 'País', lat: 1, lon: 2 })

describe('renderResults', () => {
  afterEach(() => setLang('pt'))
  it('empty message in english', () => {
    setLang('en')
    const list = document.createElement('ul')
    renderResults(list, [], () => {})
    expect(list.textContent).toBe('No city found')
  })
  it('renders results as text', () => {
    const list = document.createElement('ul')
    renderResults(list, [c('<b>x</b>')], () => {})
    expect(list.querySelector('b')).toBeNull()
    expect(list.querySelector('button')!.textContent).toBe('<b>x</b>, Região, País')
  })
  it('click picks city', () => {
    const list = document.createElement('ul')
    const onPick = vi.fn()
    const cities = [c('A'), c('B')]
    renderResults(list, cities, onPick)
    list.querySelectorAll('button')[1].click()
    expect(onPick).toHaveBeenCalledWith(cities[1])
  })
  it('empty shows message', () => {
    const list = document.createElement('ul')
    renderResults(list, [], () => {})
    expect(list.textContent).toBe('Nenhuma cidade encontrada')
  })
})

describe('applySettingsText', () => {
  afterEach(() => {
    setLang('pt')
    localStorage.clear()
  })
  it('settings text follows the language', () => {
    document.body.innerHTML = '<h1></h1><div id="current"></div><input id="q">'
    localStorage.setItem('wf.city', JSON.stringify({ name: 'Porto', region: '', country: 'PT', lat: 0, lon: 0 }))
    setLang('en'); applySettingsText(document)
    expect(document.querySelector('h1')!.textContent).toBe('Choose your city')
    expect((document.getElementById('q') as HTMLInputElement).placeholder).toBe('Search city')
    expect(document.getElementById('current')!.textContent).toBe('Current city: Porto')
    expect(document.documentElement.lang).toBe('en')
  })
})

import { useSyncExternalStore } from 'react'

export type Tema = 'sistema' | 'claro' | 'escuro'
const ouvintes = new Set<() => void>()
const escuro = matchMedia('(prefers-color-scheme: dark)')

export const lerTema = (): Tema => (document.documentElement.dataset.tema as Tema | undefined) ?? 'sistema'
export const temaVisto = (): 'light' | 'dark' => (lerTema() === 'escuro' || (lerTema() === 'sistema' && escuro.matches) ? 'dark' : 'light')

export function poeTema(t: Tema) {
  try {
    if (t === 'sistema') localStorage.removeItem('mesa-tema')
    else localStorage.setItem('mesa-tema', t)
  } catch {}
  if (t === 'sistema') delete document.documentElement.dataset.tema
  else document.documentElement.dataset.tema = t
  barra()
  ouvintes.forEach(f => f())
}
// A barra de cima do celular acompanha o fundo do app
export const barra = () => document.querySelector('meta[name=theme-color]')?.setAttribute('content', temaVisto() === 'dark' ? '#15152b' : '#ffffff')
escuro.addEventListener('change', () => {
  barra()
  ouvintes.forEach(f => f())
})
const ouve = (f: () => void) => {
  ouvintes.add(f)
  return () => ouvintes.delete(f)
}
export const useTema = () => useSyncExternalStore(ouve, lerTema)
export const useTemaVisto = () => useSyncExternalStore(ouve, temaVisto)

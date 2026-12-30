import { useEffect, useReducer, useSyncExternalStore } from 'react'
import { aviso } from '../../app/avisos'
import { apitar, prepararSom } from '../../app/som'
import { leConf, poeConf } from '../../dados/banco'
import { hojeISO, horaDe } from '../../dados/datas'
import { gravar } from '../../dados/gravar'
import { garantir, leAjuste, novaLinhaDe } from '../nucleo/modulo'

/* O cronômetro de foco. Vale a hora do aparelho, não uma contagem: fechar e abrir o app não atrasa nada */
export interface Foco {
  fase: 'foco' | 'pausa'
  ini: number
  min: number
  sobre: string
  mat?: string
  /** Milissegundos já parados, e desde quando está parado agora */
  parado: number
  desde?: number
}
export interface AjusteFoco {
  min: number
  desc: number
  sobre?: string
  mat?: string
}
export const PADRAO_FOCO: AjusteFoco = { min: 25, desc: 5 }
let f: Foco | null | undefined
const ouvintes = new Set<() => void>()
const poe = (n: Foco | null) => {
  f = n
  ouvintes.forEach(x => x())
}
export const useFoco = () =>
  useSyncExternalStore(
    x => {
      ouvintes.add(x)
      return () => void ouvintes.delete(x)
    },
    () => f,
  )
const guarda = (n: Foco | null) => (poe(n), poeConf('foco', n))
export const corrido = (x: Foco, agora = Date.now()) => (x.desde ?? agora) - x.ini - x.parado
export const falta = (x: Foco, agora = Date.now()) => x.min * 6e4 - corrido(x, agora)

export const comecar = (x: Pick<Foco, 'fase' | 'min' | 'sobre' | 'mat'>) => (prepararSom(), guarda({ ...x, ini: Date.now(), parado: 0 }))
export const pausar = () => f && guarda({ ...f, desde: Date.now() })
export const continuar = () => (prepararSom(), f?.desde && guarda({ ...f, parado: f.parado + Date.now() - f.desde, desde: undefined }))

const registro = (x: Foco, min: number) => novaLinhaDe('m-focos', { data: hojeISO(x.ini), hora: horaDe(x.ini), min, sobre: x.sobre || undefined, mat: x.mat }, 'fo-' + x.ini)
/** Para antes da hora. Menos de um minuto não conta */
export async function parar(): Promise<void> {
  const x = f
  if (!x) return
  await guarda(null)
  const min = Math.min(x.min, Math.floor(corrido(x) / 6e4))
  if (x.fase === 'pausa') return
  if (min < 1) return aviso('Foi menos de um minuto, então não contei.')
  await garantir('foco')
  const volta = await gravar([registro(x, min)])
  aviso(`${min} min de foco guardados.`, 'Desfazer', volta)
}
let vendo = false
/** Chamado a cada segundo com o app aberto, e ao abrir */
async function olha() {
  if (!f || vendo || f.desde || falta(f) > 0) return
  vendo = true
  try {
    const x = f
    const atraso = -falta(x)
    await guarda(null)
    if (x.fase === 'foco') {
      await garantir('foco')
      await gravar([registro(x, x.min)])
    }
    if (atraso < 6e4) apitar(x.fase === 'foco' ? 4 : 2)
    if (x.fase === 'foco') {
      const desc = (await leAjuste<AjusteFoco>('foco'))?.desc ?? PADRAO_FOCO.desc
      aviso(`${x.min} min de foco guardados.`, atraso < 6e5 && desc ? `Descansar ${desc} min` : undefined, () => comecar({ fase: 'pausa', min: desc, sobre: '' }))
    } else if (atraso < 6e5) aviso('O descanso acabou.', 'Novo foco', () => (location.hash = '#/foco'))
  } catch (e) {
    console.error(e)
  } finally {
    vendo = false
  }
}
export async function comecarFoco() {
  poe((await leConf<Foco | null>('foco')) ?? null)
  await olha()
  setInterval(olha, 1000)
  document.addEventListener('visibilitychange', () => document.hidden || olha())
}
/** Redesenha a cada segundo enquanto o cronômetro anda */
export function useSegundos(sim: boolean) {
  const [, x] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (!sim) return
    const t = setInterval(x, 500)
    return () => clearInterval(t)
  }, [sim])
}
export const mostraFalta = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
export const horas = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`)

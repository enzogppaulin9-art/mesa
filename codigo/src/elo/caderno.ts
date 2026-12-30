import { useSyncExternalStore } from 'react'
import { hojeISO, type Dia } from '../dados/datas'

/* O que a Mesa sabe do Caderno. Ele deixa um resumo no IndexedDB "elo" (formato em js/elo.js, no Caderno);
   aqui só se lê. A Mesa escreve apenas na loja "mesa" e nunca abre o banco do Caderno. */
export interface Materia {
  id: string
  nome: string
  cor: number
}
export interface Resumo {
  v: 1
  em: number
  dia: Dia
  total: number
  min: number
  mat: Record<string, number>
  feitos: number
  novos: number
  semVer: Record<string, number>
  venc: Record<Dia, Record<string, number>>
  mats: Materia[]
  datas: { id: string; titulo: string; tipo: 'prova' | 'entrega' | 'outro'; mat: string; data: Dia }[]
  aulas: { id: string; titulo: string; k: 'aula' | 'prova' | 'outro'; mat: string; ini: number; fim: number; dia: boolean; onde: string }[]
  /** Quando o Google Agenda foi lido e o período que veio. Só nas versões do Caderno de 31/12/2026 em diante */
  agenda?: { em: number; de: number; ate: number }
  pend: number
  notas: number
  ligado: boolean
  /** Respostas e minutos de revisão por dia, no último ano. Só nas versões do Caderno de 30/12/2026 em diante */
  estudo?: Record<Dia, [number, number]>
}
export interface NotaCaderno {
  id: string
  t: string
  mat: string
  mod: number
  txt: string
}

const pede = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, no) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
  })
let bd: Promise<IDBDatabase> | null = null
const abre = () =>
  (bd ??= (() => {
    const r = indexedDB.open('elo', 1)
    r.onupgradeneeded = () => {
      for (const l of ['caderno', 'notas', 'mesa']) r.result.createObjectStore(l)
    }
    return pede(r).then(b => {
      b.onversionchange = () => {
        b.close()
        bd = null
      }
      return b
    })
  })())

/** undefined enquanto lê; null se o Caderno nunca deixou nada */
let resumo: Resumo | null | undefined
let notas: Promise<NotaCaderno[]> | null = null
const ouvintes = new Set<() => void>()
const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('elo')

/** O Caderno ligado neste aparelho deixa o que a Mesa precisa para usar o mesmo servidor, com uma chave só dela */
export interface PonteElo {
  ref: string
  chave: string
  /** Prova, para o servidor, que este aparelho já é do dono do Caderno */
  entra: string
  seg: string
  url?: string
}
export async function pontePronta(): Promise<PonteElo | null> {
  try {
    const p = (await pede((await abre()).transaction('caderno').objectStore('caderno').get('ponte'))) as PonteElo | undefined
    return p?.seg && p.ref ? p : null
  } catch {
    return null
  }
}
const doElo = new Set<() => void>()
export const ouvirElo = (f: () => void) => {
  doElo.add(f)
  return () => void doElo.delete(f)
}

async function ler() {
  try {
    const b = await abre()
    const r = (await pede(b.transaction('caderno').objectStore('caderno').get('resumo'))) as Resumo | undefined
    resumo = r?.v === 1 ? r : null
  } catch {
    resumo = null
  }
  notas = null
  ouvintes.forEach(f => f())
}
if (canal) canal.onmessage = e => e.data === 'mudou' && ler().then(() => doElo.forEach(f => f()))

/** Diz ao Caderno que a Mesa está neste navegador, para ele começar a deixar o resumo */
export async function comecarElo() {
  await ler()
  try {
    const t = (await abre()).transaction('mesa', 'readwrite')
    t.objectStore('mesa').put(Date.now(), 'viva')
    t.oncomplete = () => canal?.postMessage('viva')
  } catch {}
}

export const useCaderno = () =>
  useSyncExternalStore(
    f => {
      ouvintes.add(f)
      return () => ouvintes.delete(f)
    },
    () => resumo,
  )

export const lerNotas = () =>
  (notas ??= abre()
    .then(b => pede(b.transaction('notas').objectStore('notas').getAll() as IDBRequest<NotaCaderno[]>))
    .catch(() => []))

/** Revisões para um dia. No dia do resumo é a conta exata do Caderno; depois dele, o que venceu mais os novos do dia */
export function revisoes(r: Resumo, dia: Dia = hojeISO()): { total: number; min: number; mat: Record<string, number> } {
  if (r.dia === dia) return { total: r.total, min: r.min, mat: r.mat }
  const mat: Record<string, number> = {}
  const soma = (m: Record<string, number>) => {
    for (const k in m) mat[k] = (mat[k] ?? 0) + m[k]!
  }
  for (const d in r.venc) if (d <= dia) soma(r.venc[d]!)
  const vistos = Object.values(mat).reduce((s, n) => s + n, 0)
  const novos = Math.min(r.novos, Object.values(r.semVer).reduce((s, n) => s + n, 0))
  let falta = novos
  for (const k in r.semVer) {
    const n = Math.min(falta, r.semVer[k]!)
    if (n) mat[k] = (mat[k] ?? 0) + n
    falta -= n
  }
  const total = vistos + novos
  return { total, min: total ? Math.max(1, Math.round(total * (r.total && r.min ? r.min / r.total : 11 / 60))) : 0, mat }
}

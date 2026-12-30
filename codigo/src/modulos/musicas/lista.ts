import { diasEntre, type Dia } from '../../dados/datas'
import type { Linha } from '../../dados/esquema'
import type { Mudanca } from '../../dados/gravar'
import { plano } from '../../motor/texto'
import { celulas, novaLinhaDe, textoDe } from '../nucleo/modulo'

/* Nível (Bronze a Diamante) e base harmônica (BH1 a BH4) são duas escalas que andam lado a lado, nunca uma só */
export const GRAUS = ['I', 'IIm', 'IIIm', 'IV', 'V', 'VIm', 'VII°']

export const semTocar = (l: Linha, hoje: Dia): number | null => (textoDe(l.v.ultima) ? Math.max(0, diasEntre(textoDe(l.v.ultima), hoje)) : null)
export const haQuanto = (n: number | null) => (n === null ? 'Nunca praticada' : n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : n < 60 ? `Há ${n} dias` : n < 730 ? `Há ${Math.round(n / 30.4)} meses` : `Há ${Math.floor(n / 365)} anos`)
/** Uma prática por música e por dia: tocar de novo no botão não conta duas vezes */
export const praticar = (l: Linha, hoje: Dia, como?: string): Mudanca[] => [novaLinhaDe('m-praticas', { data: hoje, musica: [l.id], ...(como && { como }) }, `pr-${hoje}-${l.id}`), celulas(l.id, { ultima: hoje })]

/** Sorteia sem repetir. Quem está há mais tempo parada tem mais chance; quem foi tocada hoje fica para o fim */
export function sortear(L: Linha[], n: number, hoje: Dia, sorte: () => number = Math.random): Linha[] {
  const P = L.map(l => {
    const d = semTocar(l, hoje)
    return { l, peso: d === null ? 90 : d === 0 ? 0.001 : Math.min(d, 180) + 1 }
  })
  const R: Linha[] = []
  while (R.length < n && P.length) {
    let x = sorte() * P.reduce((s, p) => s + p.peso, 0)
    let i = P.findIndex(p => (x -= p.peso) < 0)
    if (i < 0) i = P.length - 1
    R.push(P.splice(i, 1)[0]!.l)
  }
  return R
}

type Campo = 'titulo' | 'artista' | 'tom' | 'graus' | 'nivel' | 'bh' | 'link' | 'notas' | 'ultima' | 'solo' | 'ouvido'
export type Musica = Partial<Record<Campo, string>>
const CABECA: [RegExp, Campo][] = [
  [/^(musicas?|titulo|nome|cancao)$/, 'titulo'],
  [/^(artista|banda|cantor(a|\(a\))?|autor|interprete)$/, 'artista'],
  [/^(tom|tonalidade)$/, 'tom'],
  [/^(progressao.*|graus?|harmonia|acordes)$/, 'graus'],
  [/^(nivel|tier|classificacao|dificuldade)$/, 'nivel'],
  [/^(bh|base|base harmonica)$/, 'bh'],
  [/^solo.*$/, 'solo'],
  [/^(percepcao.*|ouvido)$/, 'ouvido'],
  [/^(link|cifra|url|audio)$/, 'link'],
  [/^(ultima.*|data)$/, 'ultima'],
  [/^(notas?|observac.*|obs)$/, 'notas'],
]
const nivelDe = (s: string) => /^(bronze|prata|ouro|diamante)$/.exec(plano(s).trim())?.[1]
const bhDe = (s: string) => /^bh ?([1-4])$/.exec(plano(s).trim())?.[1]
const falta = (s: string) => (/^(sim|ok|pronto|feito|completo|x|1|true|verdadeiro)$/.test(plano(s).trim()) ? 'pronto' : /^(metade|parcial|andamento|quase)/.test(plano(s).trim()) ? 'metade' : /^(nao|falta|n|0|false|falso)/.test(plano(s).trim()) ? 'falta' : undefined)
const diaBr = (s: string) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec(s.trim())
  return m ? `${m[3]!.length === 2 ? '20' + m[3] : m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}` : /^\d{4}-\d\d-\d\d$/.test(s.trim()) ? s.trim() : undefined
}
/** Lê uma lista colada: uma música por linha, copiada de uma planilha ou escrita como "Música - Artista - Tom" */
export function lerLista(t: string): Musica[] {
  const L = t.split(/\r?\n/).filter(l => l.trim())
  if (!L.length) return []
  const corta = (l: string) => (l.includes('\t') ? l.split('\t') : l.includes(';') ? l.split(';') : l.split(/\s+[-–—|]\s+/)).map(x => x.trim())
  const C = corta(L[0]!).map(x => CABECA.find(([re]) => re.test(plano(x).trim()))?.[1])
  const comCabeca = C.includes('titulo') && (C.length === 1 || C.filter(Boolean).length > 1)
  const poe = (m: Musica, c: Campo, x: string) => {
    const v = c === 'nivel' ? nivelDe(x) : c === 'bh' ? (bhDe(x) ?? /^[1-4]$/.exec(x.trim())?.[0]) : c === 'solo' || c === 'ouvido' ? falta(x) : c === 'ultima' ? diaBr(x) : x
    if (v) m[c] = c === 'bh' ? 'bh' + v : v.slice(0, 500)
  }
  return L.slice(comCabeca ? 1 : 0).flatMap(l => {
    const m: Musica = {}
    const X = corta(comCabeca ? l : l.replace(/^\s*(?:\d{1,3}[.)]\s+|[-•*]\s+)/, ''))
    if (comCabeca) X.forEach((x, i) => C[i] && x && poe(m, C[i]!, x))
    else
      for (const x of X) {
        if (!x) continue
        const c: Campo = nivelDe(x) ? 'nivel' : bhDe(x) ? 'bh' : /^https?:\/\//.test(x) ? 'link' : !m.titulo ? 'titulo' : /^[A-G](#|b)?m?$/.test(x) ? 'tom' : /^(?:[IV]+[m°º7]*)(?:[\s,–-]+[IV]+[m°º7]*)+$/.test(x) ? 'graus' : !m.artista ? 'artista' : 'notas'
        poe(m, c, x)
      }
    return m.titulo ? [m] : []
  })
}
export const chave = (titulo: string, artista: string) => plano(`${titulo}|${artista}`).replace(/[^\p{L}\d|]/gu, '')
/** Músicas novas entram; as que já existem só ganham o que estava vazio */
export function juntarLista(N: Musica[], L: Linha[]): { M: Mudanca[]; novas: number; completadas: number } {
  const ja = new Map(L.map(l => [chave(textoDe(l.v.titulo), textoDe(l.v.artista)), l]))
  const soTitulo = new Map(L.map(l => [chave(textoDe(l.v.titulo), ''), l]))
  const M: Mudanca[] = []
  const vistas = new Set<string>()
  let novas = 0
  let completadas = 0
  for (const n of N) {
    const k = chave(n.titulo!, n.artista ?? '')
    if (vistas.has(k)) continue
    vistas.add(k)
    const l = ja.get(k) ?? (n.artista ? undefined : soTitulo.get(k))
    if (!l) {
      M.push(novaLinhaDe('m-musicas', { ...n }))
      novas++
      continue
    }
    const v = Object.fromEntries(Object.entries(n).filter(([c]) => l.v[c] === undefined))
    if (Object.keys(v).length) M.push(celulas(l.id, v)), completadas++
  }
  return { M, novas, completadas }
}

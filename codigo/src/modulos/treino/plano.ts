import { bd } from '../../dados/banco'
import { diaDaSemana, somaDias, type Dia } from '../../dados/datas'
import type { Linha, Valor } from '../../dados/esquema'
import { gravar, type Mudanca } from '../../dados/gravar'
import { celulas, novaLinhaDe, numeroDe, textoDe } from '../nucleo/modulo'

/* As regras do treino, sem tela: a semana que se repete, o choque entre Dia B e corrida, a subida de nível */
export type Tipo = 'a' | 'b' | 'c' | 'corrida' | 'outro'
/** Dia da semana (0 é domingo) e os treinos dele */
export type Semana = Partial<Record<string, Tipo[]>>
export interface AjusteTreino {
  semana?: Semana
  /** Dias em que ele preferiu deixar Dia B e corrida juntos */
  ignora?: Dia[]
}
export const SEMANA_PADRAO: Semana = { 1: ['a'], 2: ['corrida'], 3: ['b'], 5: ['c'], 6: ['corrida'] }
export const NOME: Record<Tipo, string> = { a: 'Dia A', b: 'Dia B', c: 'Dia C', corrida: 'Corrida', outro: 'Outro treino' }
export const FOCO: Record<Tipo, string> = { a: 'Push e inversões', b: 'Pernas', c: 'Pull e core', corrida: '', outro: '' }
export const ADIANTE = 14

export const tipoDe = (l: Linha) => (textoDe(l.v.tipo) || 'outro') as Tipo
export const diaDe = (l: Linha) => textoDe(l.v.data)
export const estadoDe = (l: Linha) => textoDe(l.v.estado) || 'planejado'
const idPlano = (d: Dia, t: Tipo) => `tr-${d}-${t}`
const dias = (hoje: Dia, n = ADIANTE) => Array.from({ length: n }, (_, i) => somaDias(hoje, i))

/** Põe no calendário os treinos das próximas duas semanas que ainda não estão lá. O que ele tirou não volta */
export async function planejar(semana: Semana, hoje: Dia) {
  const quer = dias(hoje).flatMap(d => (semana[diaDaSemana(d)] ?? []).map(t => ({ d, t })))
  const ha = await bd.linhas.bulkGet(quer.map(q => idPlano(q.d, q.t)))
  const M = quer.filter((_, i) => !ha[i]).map(({ d, t }) => novaLinhaDe('m-treinos', { data: d, tipo: t, estado: 'planejado' }, idPlano(d, t)))
  if (M.length) await gravar(M)
}
/** Semana nova: saem os planejados que não combinam mais com ela; o que foi feito, mudado de dia ou acrescentado à mão fica */
export async function trocarSemana(semana: Semana, T: Linha[], hoje: Dia, aj: AjusteTreino) {
  const fora = T.filter(l => l.id.startsWith('tr-') && estadoDe(l) === 'planejado' && !l.v.veio && diaDe(l) >= hoje && !semana[diaDaSemana(diaDe(l))]?.includes(tipoDe(l)))
  await gravar([{ tabela: 'ajustes', id: 'treino', campos: { v: { ...aj, semana } } }, ...fora.map((l): Mudanca => ({ tabela: 'linhas', id: l.id, campos: null }))])
  await planejar(semana, hoje)
}

export const doDia = (T: Linha[], d: Dia) => T.filter(l => diaDe(l) === d)
const vale = (l: Linha) => estadoDe(l) !== 'pulado'
/** Dia B e corrida no mesmo dia, com pelo menos um deles ainda por fazer */
export const choca = (T: Linha[], d: Dia): { b: Linha; corrida: Linha } | null => {
  const L = doDia(T, d).filter(vale)
  const b = L.find(l => tipoDe(l) === 'b')
  const corrida = L.find(l => tipoDe(l) === 'corrida')
  return b && corrida && (estadoDe(b) === 'planejado' || estadoDe(corrida) === 'planejado') ? { b, corrida } : null
}
export const choques = (T: Linha[], hoje: Dia, ignora: Dia[] = []) => dias(hoje).filter(d => !ignora.includes(d) && choca(T, d))
export const chocaria = (T: Linha[], d: Dia, t: Tipo) => (t === 'b' || t === 'corrida') && doDia(T, d).some(l => vale(l) && tipoDe(l) === (t === 'b' ? 'corrida' : 'b'))

/** O dia livre mais perto, de hoje em diante. Sem nenhum vazio por perto, serve um que não junte Dia B e corrida */
export function diaLivre(T: Linha[], de: Dia, t: Tipo, hoje: Dia): Dia | null {
  const perto = Array.from({ length: 10 }, (_, i) => [somaDias(de, i + 1), somaDias(de, -i - 1)]).flat().filter(d => d >= hoje)
  // Dia que já passou não serve, e hoje só se ainda não tiver nada
  return perto.find(d => !doDia(T, d).some(vale)) ?? perto.find(d => !chocaria(T, d, t)) ?? null
}
export const mover = (l: Linha, para: Dia) => gravar([celulas(l.id, { data: para, veio: l.v.veio ?? l.v.data })])

/** Na semana que se repete: os dias com Dia B e corrida, e para onde o Dia B pode ir */
export function choqueNaSemana(s: Semana): { d: number; para: number | null } | null {
  const d = [1, 2, 3, 4, 5, 6, 0].find(d => s[d]?.includes('b') && s[d]?.includes('corrida'))
  if (d === undefined) return null
  const perto = [1, -1, 2, -2, 3, -3].map(n => (d + n + 7) % 7)
  return { d, para: perto.find(x => !s[x]?.length) ?? perto.find(x => !s[x]?.includes('corrida')) ?? null }
}

// ---- exercícios e séries ----
export interface Exercicio {
  id: string
  nome: string
  dia: string
  aq: boolean
  seg: boolean
  series: number
  alvo: number
  desc: number
  lados: boolean
  niveis: string[]
  nivel: string
  notas: string
}
export const exercicio = (l: Linha): Exercicio => ({
  id: l.id,
  nome: textoDe(l.v.nome) || 'Sem nome',
  dia: textoDe(l.v.dia),
  aq: l.v.bloco === 'aq',
  seg: l.v.conta === 'seg',
  series: Math.min(20, Math.max(1, Math.round(numeroDe(l.v.series) ?? 1))),
  alvo: Math.max(0, numeroDe(l.v.alvo) ?? 0),
  desc: Math.max(0, numeroDe(l.v.desc) ?? 0),
  lados: l.v.lados === true,
  niveis: textoDe(l.v.niveis).split(/\s*[;,]\s*/).filter(Boolean),
  nivel: textoDe(l.v.nivel),
  notas: textoDe(l.v.notas),
})
export const medida = (e: Pick<Exercicio, 'seg'>, n: number) => (e.seg ? `${n} s` : `${n} ${n === 1 ? 'repetição' : 'repetições'}`)
export const alvoFalado = (e: Exercicio) => `${e.series > 1 ? `${e.series} séries de ` : ''}${medida(e, e.alvo)}${e.lados ? ' de cada lado' : ''}`

export interface Serie {
  id: string
  ex: string
  n: number
  valor: number
  nivel: string
  treino: string
  data: Dia
}
export const serie = (l: Linha): Serie => ({ id: l.id, ex: (l.v.ex as Valor[] | undefined)?.[0] as string, n: numeroDe(l.v.n) ?? 1, valor: numeroDe(l.v.valor) ?? 0, nivel: textoDe(l.v.nivel), treino: textoDe(l.v.treino), data: textoDe(l.v.data) })
export const gravaSerie = (treino: Linha, e: Exercicio, n: number, valor: number) =>
  gravar([novaLinhaDe('m-series', { data: diaDe(treino), ex: [e.id], nivel: e.nivel || undefined, n, valor, treino: treino.id }, `se-${treino.id}-${e.id}-${n}`)])

/** As séries de cada treino em que o exercício apareceu, do mais novo para o mais antigo */
export function sessoes(S: Serie[], ex: string): { treino: string; data: Dia; L: Serie[] }[] {
  const G = new Map<string, Serie[]>()
  for (const s of S) if (s.ex === ex) G.set(s.treino || s.data, [...(G.get(s.treino || s.data) ?? []), s])
  return [...G].map(([treino, L]) => ({ treino, data: L[0]!.data, L: L.sort((a, b) => a.n - b.n) })).sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0))
}
export type Subida = { nivel: string } | { alvo: number }
/** Duas vezes seguidas com o alvo batido em todas as séries, no mesmo nível: hora de dificultar */
export function subida(e: Exercicio, S: Serie[]): Subida | null {
  if (e.aq || !e.alvo) return null
  const [a, b] = sessoes(S, e.id)
  const bateu = (x?: { L: Serie[] }) => !!x && x.L.length >= e.series && x.L.every(s => s.valor >= e.alvo && s.nivel === e.nivel)
  if (!bateu(a) || !bateu(b)) return null
  const i = e.niveis.indexOf(e.nivel)
  return i >= 0 && i < e.niveis.length - 1 ? { nivel: e.niveis[i + 1]! } : { alvo: e.alvo + (e.seg ? 5 : 2) }
}
/** A maior marca do treino passou de todas as anteriores no mesmo nível */
export function recorde(e: Exercicio, S: Serie[], treino: string): number | null {
  const L = S.filter(s => s.ex === e.id && s.nivel === e.nivel)
  const antes = L.filter(s => s.treino !== treino).map(s => s.valor)
  const agora = L.filter(s => s.treino === treino).map(s => s.valor)
  if (!antes.length || !agora.length) return null
  const m = Math.max(...agora)
  return m > Math.max(...antes) ? m : null
}

// ---- corrida ----
/** Lê "27:30", "1:02:10", "27" e "27,5" em minutos */
export function minutosDe(s: string): number | null {
  const t = s.trim()
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/.exec(t)
  if (m) return +(m[1] ?? 0) * 60 + +m[2]! + +m[3]! / 60
  const n = Number(t.replace(',', '.'))
  return t && Number.isFinite(n) && n > 0 && n < 6000 ? n : null
}
/** Minutos em "27:30" ou "1:02:10" */
export function tempo(min: number): string {
  const s = Math.round(min * 60)
  const d = (n: number) => String(n).padStart(2, '0')
  return s >= 3600 ? `${Math.floor(s / 3600)}:${d(Math.floor((s % 3600) / 60))}:${d(s % 60)}` : `${Math.floor(s / 60)}:${d(s % 60)}`
}
export const kmFalado = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km`
/** Grava a corrida e marca o treino do dia como feito; sem treino planejado, cria um */
export function gravaCorrida(v: { data: Dia; km: number; min: number; esforco?: number; rota?: string; notas?: string }, treino: Linha | undefined): { M: Mudanca[]; id: string } {
  const t = treino?.id ?? `tr-${v.data}-corrida-${Date.now().toString(36)}`
  const T = { data: v.data, tipo: 'corrida', estado: 'feito', min: Math.round(v.min), esforco: v.esforco, notas: v.notas || undefined }
  return {
    id: t,
    M: [treino ? celulas(t, T) : novaLinhaDe('m-treinos', T, t), novaLinhaDe('m-corridas', { ...v, min: Math.round(v.min * 100) / 100, rota: v.rota || undefined, notas: v.notas || undefined }, 'co-' + t)],
  }
}

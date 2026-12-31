import type { Dia } from '../../dados/datas'
import type { Linha, Valor } from '../../dados/esquema'
import type { Mudanca } from '../../dados/gravar'
import { plano } from '../../motor/texto'

/* Três planilhas: tópicos, reflexões (e sessões, que são reflexões com dia marcado) e blocos.
   Um bloco sem reflexão é uma recordação solta ou um assunto para a próxima sessão. */
export interface Topico {
  id: string
  nome: string
  cor: number
}
export interface Bloco {
  id: string
  ordem: number
  nome: string
  texto: string
  reflexao?: string
  topicos: string[]
  quando: string
  data: Dia
  levar: boolean
  falado?: Dia
}
export interface Reflexao {
  id: string
  nome: string
  data: Dia
  sessao: boolean
  hora?: string
  criado: number
  B: Bloco[]
}
export interface Tudo {
  T: Topico[]
  /** Da mais nova para a mais velha */
  R: Reflexao[]
  B: Bloco[]
}
const s = (v: Valor | undefined) => (typeof v === 'string' ? v : '')
const ids = (v: Valor | undefined) => (Array.isArray(v) ? v : [])

export function montar(LT: Linha[], LR: Linha[], LB: Linha[]): Tudo {
  const T = LT.map(l => ({ id: l.id, nome: s(l.v.nome) || 'Sem nome', cor: typeof l.v.cor === 'number' ? ((l.v.cor % 8) + 8) % 8 : 0 })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const vivos = new Set(T.map(t => t.id))
  const R = new Map(LR.map(l => [l.id, { id: l.id, nome: s(l.v.nome), data: s(l.v.data), sessao: l.v.tipo === 'sessao', hora: s(l.v.hora) || undefined, criado: l.criado, B: [] } as Reflexao]))
  const B = LB.map((l): Bloco => {
    const r = ids(l.v.reflexao)[0]
    return { id: l.id, ordem: l.ordem, nome: s(l.v.nome), texto: s(l.v.texto), reflexao: r && R.has(r) ? r : undefined, topicos: ids(l.v.topico).filter(t => vivos.has(t)), quando: s(l.v.quando), data: s(l.v.data), levar: l.v.levar === true, falado: s(l.v.falado) || undefined }
  }).sort((a, b) => a.ordem - b.ordem || (a.id < b.id ? -1 : 1))
  for (const b of B) if (b.reflexao) R.get(b.reflexao)!.B.push(b)
  return { T, B, R: [...R.values()].sort((a, b) => (a.data !== b.data ? (a.data < b.data ? 1 : -1) : b.criado - a.criado)) }
}

export const vazio = (b: Pick<Bloco, 'texto' | 'nome'>) => !b.texto.trim() && (!b.nome.trim() || COMECOS.includes(b.nome) || DA_SESSAO.includes(b.nome))
/** Títulos prontos para começar um bloco; dá para trocar por qualquer outro */
export const COMECOS = ['O que aconteceu', 'O que senti', 'O que pensei', 'O que aprendi']
export const DA_SESSAO = ['O que conversamos', 'O que ficou para mim', 'Para fazer até a próxima']
export const SUGESTOES = ['Família', 'Infância', 'Amizades', 'Relacionamentos', 'Faculdade', 'Trabalho', 'Sobre mim']
/** Uma frase que diz do que se trata: o título, ou o começo do que está escrito */
export const resumo = (r: Reflexao) => r.nome.trim() || trecho(r.B.find(b => b.texto.trim())?.texto ?? '', 80)
export const trecho = (t: string, n: number) => {
  const x = t.replace(/\s+/g, ' ').trim()
  return x.length <= n ? x : x.slice(0, x.lastIndexOf(' ', n) > n * 0.6 ? x.lastIndexOf(' ', n) : n).replace(/[\s,.;:]+$/, '') + '…'
}

/** Onde cortar o texto: no cursor, se ele está no meio; senão, um pedaço por parágrafo. null quando não há onde */
export function pedacos(texto: string, cursor: number | null): string[] | null {
  if (cursor !== null && cursor > 0 && cursor < texto.length) {
    const L = [texto.slice(0, cursor).trimEnd(), texto.slice(cursor).trimStart()]
    if (L[0] && L[1]) return L
  }
  const P = porParagrafo(texto)
  return P.length > 1 ? P : null
}
export const porParagrafo = (t: string) => {
  const L = t.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean)
  return L.length > 1 ? L : t.split('\n').map(x => x.trim()).filter(Boolean)
}
/** Lugares entre um bloco e o seguinte, para o que entra no meio */
export const entre = (a: number, b: number | undefined, n: number) => Array.from({ length: n }, (_, i) => (b === undefined || b <= a ? a + i + 1 : a + ((b - a) * (i + 1)) / (n + 1)))
/** Troca de lugar com o vizinho. Os lugares são refeitos se dois blocos dividirem o mesmo */
export function mover(L: Bloco[], id: string, d: -1 | 1): Mudanca[] {
  const i = L.findIndex(b => b.id === id)
  if (i < 0 || !L[i + d]) return []
  const N = [...L]
  ;[N[i], N[i + d]] = [N[i + d]!, N[i]!]
  const O = L.map(b => b.ordem)
  for (let k = 1; k < O.length; k++) if (O[k]! <= O[k - 1]!) O[k] = O[k - 1]! + 1
  return N.flatMap((b, k): Mudanca[] => (b.ordem === O[k] ? [] : [{ tabela: 'linhas', id: b.id, campos: { ordem: O[k]! } }]))
}

export interface DoTopico {
  t: Topico
  L: Bloco[]
}
const quandoFoi = (b: Bloco, R: Map<string, Reflexao>) => (b.reflexao && R.get(b.reflexao)?.data) || b.data
/** Tudo que foi escrito sobre um tópico, do mais novo para o mais velho */
export function doTopico(x: Tudo, id: string | null): Bloco[] {
  const R = new Map(x.R.map(r => [r.id, r]))
  return x.B.filter(b => b.texto.trim() || b.nome.trim())
    .filter(b => (id === null ? !b.topicos.length && !b.reflexao && !b.levar && !b.falado : b.topicos.includes(id)))
    .sort((a, b) => {
      const [p, q] = [quandoFoi(a, R), quandoFoi(b, R)]
      return p === q ? b.ordem - a.ordem : p < q ? 1 : -1
    })
}
export const paraLevar = (x: Tudo) => x.B.filter(b => b.levar && !b.falado && (b.texto.trim() || b.nome.trim()))
export const jaFaladas = (x: Tudo) => x.B.filter(b => b.falado).sort((a, b) => (a.falado! < b.falado! ? 1 : -1))
/** A sessão marcada de hoje em diante, se ainda não começou a ser escrita */
export const proxima = (x: Tudo, hoje: Dia) => x.R.filter(r => r.sessao && r.data >= hoje && r.B.every(b => !b.texto.trim())).at(-1)
export function procurar(x: Tudo, q: string): { r: Reflexao[]; b: Bloco[] } {
  const P = plano(q).split(/\s+/).filter(Boolean)
  if (!P.length) return { r: [], b: [] }
  const nomes = new Map(x.T.map(t => [t.id, t.nome]))
  const tem = (t: string) => {
    const y = plano(t)
    return P.every(p => y.includes(p))
  }
  const doBloco = (b: Bloco) => [b.nome, b.texto, b.quando, ...b.topicos.map(t => nomes.get(t))].join(' ')
  return { r: x.R.filter(r => tem([r.nome, ...r.B.map(doBloco)].join(' '))), b: x.B.filter(b => !b.reflexao && tem(doBloco(b))) }
}

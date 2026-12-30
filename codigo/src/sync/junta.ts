import type { Tabela } from '../dados/esquema'
import { relogioDe } from '../dados/relogio'

/* Junta a versão daqui com a que veio de outro aparelho, campo a campo. Sem banco e sem tela, para os testes.
   Cada campo tem o seu relógio (r): vale o mais novo. Textos de página, colunas e outras listas com id são juntados
   por dentro, com a versão de antes no meio, para uma mudança não apagar a outra. */
export type Solto = Record<string, unknown>
export interface Reg extends Solto {
  id: string
  criado: number
  mod: number
  r?: Record<string, string>
}
/** O que mudou aqui e ainda não foi. `de` é o relógio que o servidor tinha; `velho`, o valor de antes dos campos que se juntam por dentro */
export interface Pendente {
  campos: string[]
  de?: Record<string, string>
  velho?: Solto
}
export interface Disputa {
  tipo: 'campo' | 'voltou' | 'trecho'
  campo?: string
  ficou?: unknown
  outro?: unknown
  /** Relógio do que perdeu: diz quando e em qual aparelho */
  de: string
}
export interface Junto extends Pendente {
  novo: Reg
  de: Record<string, string>
  velho: Solto
  disputas: Disputa[]
  /** O que está guardado aqui precisa mudar */
  mudou: boolean
  /** O texto da página foi juntado: o que sai dele (busca e ligações) precisa ser refeito */
  texto: boolean
}

export function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (Array.isArray(a)) return a.length === (b as unknown[]).length && a.every((x, i) => igual(x, (b as unknown[])[i]))
  const A = a as Solto
  const B = b as Solto
  const K = Object.keys(A).filter(k => A[k] !== undefined)
  return K.length === Object.keys(B).filter(k => B[k] !== undefined).length && K.every(k => igual(A[k], B[k]))
}
const objeto = (x: unknown): x is Solto => !!x && typeof x === 'object' && !Array.isArray(x)
const comId = (x: unknown): x is (Solto & { id: string })[] => Array.isArray(x) && x.every(i => objeto(i) && typeof i.id === 'string')
const nomes = (x: unknown): x is string[] => Array.isArray(x) && x.every(i => typeof i === 'string')

const PROPRIOS = new Set(['id', 'mod', 'r', 'criado'])
/** Campos que se juntam por dentro */
export const porDentro = (t: Tabela, f: string) => (t === 'paginas' && (f === 'blocos' || f === 'tags')) || (t === 'bases' && (f === 'colunas' || f === 'total')) || (t === 'ajustes' && f === 'v')
/** Campos que o app calcula ou que só arrumam a tela: valem pelo relógio, sem incomodar ninguém */
const CALADOS = new Set(['ordem', 'texto', 'liga', 'lixo', 'fav', 'feitaEm', 'modulo', 'base', 'tipo', 'bytes'])
const FALAM: Partial<Record<Tabela, true>> = { tarefas: true, entrada: true, paginas: true, linhas: true }

export const valorDe = (t: Tabela, o: Reg, f: string) => (t === 'linhas' && f.startsWith('v.') ? (o.v as Solto | undefined)?.[f.slice(2)] : o[f])
export function camposDe(t: Tabela, o: Reg): string[] {
  const K = new Set<string>()
  for (const k of [...Object.keys(o), ...Object.keys(o.r ?? {})]) if (!PROPRIOS.has(k) && k !== '*' && !(t === 'linhas' && k === 'v')) K.add(k)
  if (t === 'linhas') for (const k of Object.keys((o.v as Solto | undefined) ?? {})) K.add('v.' + k)
  return [...K]
}
const maior = (a: string, b: string) => (a > b ? a : b)
export const ultimoRelogio = (o: Reg) => Object.values(o.r ?? {}).reduce(maior, '')

export function juntar(t: Tabela, L: Reg, R: Reg, F: Pendente | undefined, marca: () => string, novoId: () => string): Junto {
  const espera = new Set(F?.campos)
  // '*': a primeira vez que os dois se encontram. Não se sabe o que mudou, então tudo conta como mudado
  const pende = (f: string) => espera.has(f) || espera.has('*')
  const K = [...new Set([...camposDe(t, L), ...camposDe(t, R)])]
  const C: Record<string, string> = {}
  const X: Solto = {}
  const disputas: Disputa[] = []
  let texto = false
  // Mudou no outro lado desde a última vez que os dois se falaram?
  const mudouLa = (f: string) => relogioDe(R, f) !== (pende(f) ? F!.de?.[f] : relogioDe(L, f))
  for (const f of K) {
    const a = valorDe(t, L, f)
    const b = valorDe(t, R, f)
    const ca = relogioDe(L, f)
    const cb = relogioDe(R, f)
    // Mesmo relógio, ou os dois chegaram ao mesmo valor: não há o que juntar
    if (ca === cb || igual(a, b)) {
      X[f] = b
      C[f] = cb
      continue
    }
    const daqui = ca > cb
    const disputado = pende(f) && mudouLa(f) && ca > '0' && cb > '0'
    if (disputado && porDentro(t, f)) {
      const D: { trecho: boolean } = { trecho: false }
      const x = L.id === 'cofre' && t === 'ajustes' ? juntaCofre(F!.velho?.v, a, b, daqui) : f === 'blocos' ? juntaBlocos(F!.velho?.[f], a, b, daqui, novoId, D) : tres(F!.velho?.[f], a, b, daqui)
      X[f] = x
      C[f] = igual(x, b) ? cb : igual(x, a) && daqui ? ca : marca()
      if (f === 'blocos') texto = true
      if (D.trecho) disputas.push({ tipo: 'trecho', campo: f, de: daqui ? cb : ca })
      continue
    }
    X[f] = daqui ? a : b
    C[f] = daqui ? ca : cb
    if (disputado && FALAM[t] && !CALADOS.has(f)) disputas.push({ tipo: 'campo', campo: f, ficou: X[f], outro: daqui ? b : a, de: daqui ? cb : ca })
  }
  // Excluído em um aparelho e mudado no outro: a mudança vence, e o item volta
  if (X.lixo !== undefined && F?.de && !espera.has('*')) {
    const conta = (f: string) => f !== 'lixo' && !CALADOS.has(f)
    const tireiAqui = espera.has('lixo') && L.lixo !== undefined
    const tirouLa = R.lixo !== undefined && mudouLa('lixo')
    if ((tireiAqui && !tirouLa && K.some(f => conta(f) && mudouLa(f))) || (tirouLa && !tireiAqui && [...espera].some(conta))) {
      disputas.push({ tipo: 'voltou', de: C.lixo! })
      X.lixo = undefined
      C.lixo = marca()
    }
  }

  const campos = K.filter(f => C[f] !== relogioDe(R, f))
  // Sem nada para mandar, as datas são as de lá: todos os aparelhos precisam terminar iguais
  const novo: Reg = { id: L.id, criado: campos.length ? Math.min(L.criado, R.criado) : R.criado, mod: campos.length ? Math.max(L.mod, R.mod) : R.mod }
  const r: Record<string, string> = {}
  const geral = t === 'linhas' ? (R.r?.['*'] ?? (campos.length ? L.r?.['*'] : undefined)) : undefined
  if (geral !== undefined) r['*'] = geral
  if (t === 'linhas') novo.v = {}
  for (const f of K) {
    if (X[f] !== undefined) {
      if (t === 'linhas' && f.startsWith('v.')) (novo.v as Solto)[f.slice(2)] = X[f]
      else novo[f] = X[f]
    }
    if (C[f] !== (geral ?? '')) r[f] = C[f]!
  }
  if (Object.keys(r).length) novo.r = r
  return {
    novo,
    campos,
    de: Object.fromEntries(campos.map(f => [f, relogioDe(R, f)])),
    velho: Object.fromEntries(campos.filter(f => porDentro(t, f) && R[f] !== undefined).map(f => [f, R[f]])),
    disputas,
    mudou: novo.criado !== L.criado || novo.mod !== L.mod || !igual(novo.r ?? {}, L.r ?? {}) || K.some(f => !igual(X[f], valorDe(t, L, f))),
    texto,
  }
}

/** Três versões: a de antes, a daqui e a de lá. Onde só um lado mudou, vale ele; onde os dois mudaram, vale o mais novo */
export function tres(base: unknown, a: unknown, b: unknown, daqui: boolean): unknown {
  if (igual(a, b) || igual(base, a)) return b
  if (igual(base, b)) return a
  if (objeto(a) && objeto(b)) {
    const B = objeto(base) ? base : {}
    const R: Solto = {}
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const x = tres(B[k], a[k], b[k], daqui)
      if (x !== undefined) R[k] = x
    }
    return R
  }
  if (comId(a) && comId(b)) return juntaLista(comId(base) ? base : [], a, b, daqui, (p, x, y) => [tres(p, x, y, daqui) as Solto & { id: string }])
  if (nomes(a) && nomes(b)) {
    const B = new Set(nomes(base) ? base : [])
    const [g, p] = daqui ? [a, b] : [b, a]
    return [...g.filter(x => p.includes(x) || !B.has(x)), ...p.filter(x => !g.includes(x) && !B.has(x))]
  }
  return daqui ? a : b
}
/** O cofre do PIN: cada chave vale inteira, sem misturar o embrulho de um lado com o do outro */
function juntaCofre(base: unknown, a: unknown, b: unknown, daqui: boolean): unknown {
  const K = (x: unknown) => ((x as { K?: Solto } | undefined)?.K ?? {}) as Solto
  const R: Solto = {}
  for (const k of new Set([...Object.keys(K(a)), ...Object.keys(K(b))])) {
    const [v, x, y] = [K(base)[k], K(a)[k], K(b)[k]]
    R[k] = x === undefined ? y : y === undefined ? x : igual(v, x) ? y : igual(v, y) ? x : daqui ? x : y
  }
  return { ...(tres({ ...(base as Solto), K: 0 }, { ...(a as Solto), K: 0 }, { ...(b as Solto), K: 0 }, daqui) as Solto), K: R }
}
type Item = Solto & { id: string }
/** A ordem é a do lado mais novo. O que só o outro tem entra depois do vizinho que ele tinha lá */
function juntaLista<T extends Item>(base: T[], a: T[], b: T[], daqui: boolean, os2: (base: T | undefined, a: T, b: T) => T[]): T[] {
  const [g, p] = daqui ? [a, b] : [b, a]
  const B = new Map(base.map(x => [x.id, x]))
  const G = new Map(g.map(x => [x.id, x]))
  const P = new Map(p.map(x => [x.id, x]))
  const R: T[] = []
  for (const x of g) {
    const y = P.get(x.id)
    const v = B.get(x.id)
    if (y) R.push(...(daqui ? os2(v, x, y) : os2(v, y, x)))
    // Saiu no outro lado: só some se aqui ninguém mexeu nele
    else if (!v || !igual(v, x)) R.push(x)
  }
  let antes: string | null = null
  for (const y of p) {
    const v = B.get(y.id)
    if (!G.has(y.id) && (!v || !igual(v, y))) {
      const i = antes === null ? -1 : R.findIndex(x => x.id === antes)
      R.splice(antes === null ? 0 : i < 0 ? R.length : i + 1, 0, y)
    }
    if (R.some(x => x.id === y.id)) antes = y.id
  }
  return R
}
/** Para o editor: a página mudou por baixo do que a pessoa está escrevendo */
export const juntarTexto = (base: unknown, daqui: unknown, deLa: unknown, novoId: () => string) => juntaBlocos(base, daqui, deLa, true, novoId, { trecho: false })
const vazio = (b: Solto) => b.type === 'paragraph' && Array.isArray(b.content) && !b.content.length && !(b.children as unknown[] | undefined)?.length
/** Blocos da página. O mesmo bloco escrito nos dois lados aparece duas vezes, uma embaixo da outra */
function juntaBlocos(base: unknown, a: unknown, b: unknown, daqui: boolean, novoId: () => string, D: { trecho: boolean }): unknown {
  if (!comId(a) || !comId(b)) return daqui ? a : b
  const semVazios = (L: Item[], outro: Item[], antes: Item[]) => L.filter(x => !vazio(x) || outro.some(y => y.id === x.id) || antes.some(y => y.id === x.id))
  const junta = (base: Item[], a: Item[], b: Item[]): Item[] => {
    // Cada aparelho deixa um parágrafo vazio no fim: o de um lado só não precisa ir junto
    const [x, y] = daqui ? [a, semVazios(b, a, base)] : [semVazios(a, b, base), b]
    return juntaLista(base, x, y, daqui, (v, p, q) => {
      const corpo = ({ children: _, ...o }: Item) => o
      const filhos = (o?: Item) => (comId(o?.children) ? o.children : []) as Item[]
      const F = junta(filhos(v), filhos(p), filhos(q))
      const com = (o: Item) => ({ ...o, ...(o.children !== undefined || F.length ? { children: F } : {}) })
      const [cp, cq, cv] = [corpo(p), corpo(q), v && corpo(v)]
      if (igual(cp, cq) || (cv && igual(cv, cp))) return [com(q)]
      if (cv && igual(cv, cq)) return [com(p)]
      const [fica, outro] = daqui ? [p, cq] : [q, cp]
      if (vazio(outro)) return [com(fica)]
      if (vazio(corpo(fica) as Solto)) return [com({ ...outro, children: fica.children } as Item)]
      D.trecho = true
      return [com(fica), { ...outro, id: novoId(), children: [] } as Item]
    })
  }
  const vistos = new Set<string>()
  // Um bloco levado para outro lugar em um dos lados pode aparecer duas vezes: o editor não aceita ids repetidos
  const unicos = (L: Item[]): Item[] =>
    L.flatMap(x => {
      if (vistos.has(x.id)) return []
      vistos.add(x.id)
      return [comId(x.children) ? { ...x, children: unicos(x.children) } : x]
    })
  return unicos(junta(comId(base) ? base : [], a, b))
}

import Dexie from 'dexie'
import { useMemo, useSyncExternalStore } from 'react'
import { Motor, vizinhas, vizinhasDasLinhas, type Planilha } from '../motor/base'
import { bd } from './banco'
import { PROTEGIDAS, semFechadas } from './cofre'
import type { Base, Linha, Pagina, Tabela, Visao } from './esquema'
import { aoGravar, type Aviso } from './gravar'

/* Páginas e planilhas abertas ficam na memória. Cada gravação atualiza só o que mudou,
   em vez de ler milhares de linhas do banco outra vez. Outra janela da Mesa avisa por um canal. */
type Ficha = Omit<Pagina, 'blocos' | 'texto'>
const ficha = ({ blocos: _, texto: __, ...f }: Pagina): Ficha => f
export type { Ficha }

class Loja<T extends { id: string; lixo?: number }> {
  dados: Map<string, T> | null = null
  private ouvintes = new Set<() => void>()
  private vindo: Promise<void> | null = null
  constructor(
    private ler: () => Promise<T[]>,
    private limpa: (o: never) => T = o => o,
  ) {}
  ouvir = (f: () => void) => {
    this.ouvintes.add(f)
    if (!this.dados) this.carregar()
    return () => void this.ouvintes.delete(f)
  }
  ver = () => this.dados
  carregar(): Promise<void> {
    return (this.vindo ??= this.ler().then(L => {
      this.vindo = null
      this.poe(new Map(L.map(o => [o.id, o])))
    }))
  }
  private poe(d: Map<string, T>) {
    this.dados = d
    this.ouvintes.forEach(f => f())
  }
  mudou(A: Aviso) {
    if (!A.length) return
    // Uma leitura no meio do caminho pode ter pego os dados de antes
    if (this.vindo) return void this.vindo.then(() => this.mudou(A))
    if (!this.dados) return
    const d = new Map(this.dados)
    for (const a of A)
      if (a.novo) d.set(a.id, this.limpa(a.novo as never))
      else d.delete(a.id)
    this.poe(d)
  }
}
export const lojaPaginas = new Loja<Ficha>(async () => {
  const L: Ficha[] = []
  await bd.paginas.each(p => void L.push(ficha(p)))
  return L
}, ficha)
export const lojaBases = new Loja<Base>(() => bd.bases.toArray())
export const lojaVisoes = new Loja<Visao>(() => bd.visoes.toArray())

const useLoja = <T extends { id: string; lixo?: number }>(l: Loja<T>) => useSyncExternalStore(l.ouvir, l.ver)
/** Todas as páginas, sem o conteúdo; null enquanto abre */
export const usePaginas = () => useLoja(lojaPaginas)
export const useBases = () => useLoja(lojaBases)
export function useVisoes(base: string): Visao[] | null {
  const V = useLoja(lojaVisoes)
  return useMemo(() => V && [...V.values()].filter(v => v.base === base && !v.lixo).sort((a, b) => a.ordem - b.ordem || a.criado - b.criado), [V, base])
}

// ---- linhas das planilhas ----
interface Folha {
  linhas: Linha[]
  tudo: boolean
  /** Conta as leituras: só a mais nova vale */
  vez?: number
  vindo: Promise<void> | null
}
const folhas = new Map<string, Folha>()
const ouvintes = new Set<() => void>()
let versao = 0
const avisa = () => {
  versao++
  ouvintes.forEach(f => f())
}
const naOrdem = (a: Linha, b: Linha) => a.ordem - b.ordem || a.criado - b.criado || (a.id < b.id ? -1 : 1)
const faixa = (b: string) => bd.linhas.where('[base+ordem]').between([b, Dexie.minKey], [b, Dexie.maxKey])
/** As primeiras 200 linhas aparecem antes das outras */
export function carregarLinhas(b: string, deNovo = false): Promise<void> {
  let f = folhas.get(b)
  if (f && !deNovo) return f.vindo ?? Promise.resolve()
  if (!f) folhas.set(b, (f = { linhas: [], tudo: false, vindo: null }))
  const F = f
  const vez = (F.vez = (F.vez ?? 0) + 1)
  const p = (async () => {
    if (!deNovo) {
      F.linhas = (await faixa(b).limit(200).toArray()).filter(l => !l.lixo).map(semFechadas)
      avisa()
    }
    const L = (await faixa(b).toArray()).filter(l => !l.lixo).map(semFechadas)
    if (F.vez !== vez) return
    F.linhas = L.sort(naOrdem)
    F.tudo = true
    F.vindo = null
    avisa()
  })()
  F.vindo = p
  return p
}
function linhasMudaram(A: Aviso) {
  const por = new Map<string, Aviso>()
  const semBase: string[] = []
  for (const a of A) {
    const b = (a.novo as Linha | undefined)?.base
    if (b) por.set(b, [...(por.get(b) ?? []), a])
    else semBase.push(a.id)
  }
  if (A.length > 300 && por.size === 1) por.set([...por.keys()][0]!, A.filter(a => a.novo))
  let mexeu = false
  for (const [b, f] of folhas) {
    const M = por.get(b) ?? []
    if (!M.length && !semBase.length) continue
    if (f.vindo) {
      // Ainda lendo: lê de novo para não perder a mudança
      carregarLinhas(b, true)
      continue
    }
    const novas = new Map(M.map(a => [a.id, semFechadas(a.novo as Linha)]))
    const fora = new Set(semBase)
    let ordem = false
    const L: Linha[] = []
    for (const l of f.linhas) {
      const n = novas.get(l.id)
      novas.delete(l.id)
      if (fora.has(l.id) || n?.lixo) continue
      if (n && n.ordem !== l.ordem) ordem = true
      L.push(n ?? l)
    }
    for (const n of novas.values()) if (!n.lixo) L.push(n), (ordem = true)
    f.linhas = ordem ? L.sort(naOrdem) : L
    mexeu = true
  }
  if (mexeu) avisa()
}

// ---- avisos entre janelas ----
const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('mesa')
const aplica = (A: Aviso) => {
  const de = (t: Tabela) => A.filter(a => a.tabela === t)
  lojaPaginas.mudou(de('paginas'))
  lojaBases.mudou(de('bases'))
  lojaVisoes.mudou(de('visoes'))
  const L = de('linhas')
  if (L.length) linhasMudaram(L)
}
aoGravar(A => {
  aplica(A)
  const T = [...new Set(A.map(a => a.tabela))]
  if (T.some(t => ['paginas', 'bases', 'visoes', 'linhas'].includes(t))) canal?.postMessage(T)
})
if (canal) {
  canal.onmessage = (e: MessageEvent<Tabela[]>) => {
    if (e.data.includes('paginas') && lojaPaginas.dados) lojaPaginas.carregar()
    if (e.data.includes('bases') && lojaBases.dados) lojaBases.carregar()
    if (e.data.includes('visoes') && lojaVisoes.dados) lojaVisoes.carregar()
    if (e.data.includes('linhas')) for (const b of folhas.keys()) carregarLinhas(b, true)
  }
  // No Node, o canal aberto não deixaria os testes terminarem
  ;(canal as { unref?: () => void }).unref?.()
}

/** O PIN abriu ou fechou: o que está na memória das planilhas protegidas não vale mais */
export const trocouCofre = (mais: string[] = []) => {
  for (const b of folhas.keys()) if (PROTEGIDAS.has(b) || mais.includes(b)) carregarLinhas(b, true)
}

export const useVersao = () =>
  useSyncExternalStore(
    f => {
      ouvintes.add(f)
      return () => void ouvintes.delete(f)
    },
    () => versao,
  )

/** Esta planilha e todas as que ela usa nas contas, direto ou por meio de outra */
export function reunir(id: string, nomes: Map<string, { nome: string }> | null, bases: Map<string, Base> | null): { P: Map<string, Planilha>; faltam: string[] } {
  const P = new Map<string, Planilha>()
  const faltam: string[] = []
  const anda = (b: string) => {
    if (P.has(b)) return
    const base = bases?.get(b)
    if (!base) return
    const f = folhas.get(b)
    if (!f) faltam.push(b)
    P.set(b, { id: b, nome: nomes?.get(b)?.nome ?? '', base, linhas: f?.linhas ?? [] })
    for (const v of vizinhas(base)) anda(v)
    if (f) for (const v of vizinhasDasLinhas(base, f.linhas)) anda(v)
  }
  anda(id)
  return { P, faltam }
}
export const folha = (b: string) => folhas.get(b)
/** Para contas fora da tela: exportar, backup e conferência de importação */
export async function motorDe(ids: string[], hoje?: string): Promise<Motor> {
  await Promise.all([lojaPaginas.dados ?? lojaPaginas.carregar(), lojaBases.dados ?? lojaBases.carregar()])
  const P = new Map<string, Planilha>()
  let L = ids
  while (L.length) {
    await Promise.all(L.map(async b => folhas.get(b)?.tudo || (await carregarLinhas(b))))
    const antes = P.size
    for (const id of ids) for (const [b, p] of reunir(id, lojaPaginas.dados, lojaBases.dados).P) P.set(b, p)
    L = [...P.keys()].filter(b => !folhas.get(b)?.tudo)
    if (!L.length && P.size === antes) break
  }
  return new Motor(P, hoje)
}

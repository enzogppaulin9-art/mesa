import { useSyncExternalStore } from 'react'
import { bd } from '../../dados/banco'
import type { Linha, Modulo, Pagina } from '../../dados/esquema'
import { gravar, type Desfazer, type Mudanca } from '../../dados/gravar'
import { descendentes } from '../../dados/lixeira'
import { novoId } from '../../dados/relogio'
import { lojaPaginas, type Ficha } from '../../dados/vivo'
import { plano } from '../../motor/texto'
import { COM_PLANILHAS, SEMENTES } from '../nucleo/sementes'
import type { Bloco } from './markdown'

/* A árvore de páginas: quem fica dentro de quem, em que ordem, e o que dá para fazer com uma página */
export type Todas = Map<string, Ficha>
const DE_FABRICA = new Set(SEMENTES.map(s => s.id))
/** As planilhas que vêm com um módulo. As que a pessoa põe dentro dele também têm `modulo`, mas são dela */
export const deFabrica = (id: string) => DE_FABRICA.has(id)
/** O módulo em que nasce o que for criado dentro desta página */
export const moduloDe = (pai?: string) => (pai && !deFabrica(pai) ? lojaPaginas.dados?.get(pai)?.modulo : undefined)
export const naOrdem = (a: Ficha, b: Ficha) => a.ordem - b.ordem || a.criado - b.criado
/** Filhas de cada página; a chave '' tem as do começo da árvore. Página cuja mãe sumiu também fica ali.
    Com `m`, a árvore é a das planilhas que a pessoa pôs naquele módulo */
export function filhas(P: Todas, m?: Modulo): Map<string, Ficha[]> {
  const F = new Map<string, Ficha[]>()
  for (const p of P.values()) {
    if (p.lixo || p.modelo || p.modulo !== m || deFabrica(p.id)) continue
    const pai = p.pai && P.get(p.pai)
    const k = pai && !pai.lixo && !pai.modelo && pai.modulo === m ? pai.id : ''
    const l = F.get(k)
    if (l) l.push(p)
    else F.set(k, [p])
  }
  for (const l of F.values()) l.sort(naOrdem)
  return F
}
export function caminho(P: Todas, id: string): Ficha[] {
  const R: Ficha[] = []
  let p = P.get(P.get(id)?.pai ?? '')
  while (p && !p.lixo && R.length < 40 && !R.includes(p)) {
    R.unshift(p)
    p = P.get(p.pai ?? '')
  }
  return R
}
export const nomeDe = (p?: { nome: string }) => p?.nome.trim() || 'Sem nome'
export const abre = (id: string) => 'p/' + id
export const ordemNova = (P: Todas | null, pai?: string) => Math.max(-1, ...[...(P?.values() ?? [])].filter(p => (p.pai ?? '') === (pai ?? '') && !p.lixo).map(p => p.ordem)) + 1

export async function novaPagina(c: { nome?: string; pai?: string; blocos?: Bloco[]; texto?: string; liga?: string[]; tags?: string[] } = {}): Promise<string> {
  const id = novoId()
  await gravar([{ tabela: 'paginas', id, campos: { ...c, modulo: moduloDe(c.pai), nome: c.nome ?? '', tipo: 'texto', ordem: ordemNova(lojaPaginas.dados, c.pai) } }])
  return id
}
/** Para onde a página pode ir: qualquer lugar, menos dentro dela mesma */
export function destinos(P: Todas, id: string): Ficha[] {
  const F = filhas(P)
  const fora = new Set([id])
  const anda = (i: string) => F.get(i)?.forEach(f => fora.add(f.id) && anda(f.id))
  anda(id)
  return [...P.values()].filter(p => !p.lixo && !p.modelo && !p.modulo && !fora.has(p.id))
}
/** Leva a página, com tudo dentro, para outra página ou para dentro de um módulo. No Painel, o que estava à vista continua */
export async function mover(id: string, pai?: string, m: Modulo | undefined = moduloDe(pai)): Promise<Desfazer> {
  const P = lojaPaginas.dados
  const M: Mudanca[] = [{ tabela: 'paginas', id, campos: { pai, modulo: m, ordem: ordemNova(P, pai) } }]
  if (P?.get(id)?.modulo !== m) {
    for (const p of await descendentes(id)) M.push({ tabela: 'paginas', id: p.id, campos: { modulo: m } })
    const aj = ((await bd.ajustes.get('painel'))?.v ?? {}) as Record<string, { fora?: boolean }>
    if (m && !aj[id]?.fora) M.push({ tabela: 'ajustes', id: 'painel', campos: { v: { ...aj, [id]: { ...aj[id], fora: false } } } })
  }
  return gravar(M)
}
/** Sobe ou desce entre as irmãs. Renumera todas, para a ordem nunca empatar */
export function deslocar(P: Todas, id: string, d: number): Promise<Desfazer> | null {
  const p = P.get(id)!
  const F = filhas(P, p.modulo)
  const L = [...(F.get(p.pai ?? '') ?? F.get('') ?? [])]
  const i = L.findIndex(x => x.id === id)
  if (i < 0 || i + d < 0 || i + d >= L.length) return null
  L.splice(i + d, 0, L.splice(i, 1)[0]!)
  return gravar(L.flatMap((x, k) => (x.ordem === k ? [] : [{ tabela: 'paginas', id: x.id, campos: { ordem: k } } as Mudanca])))
}

/** Copia uma página com tudo dentro. As ligações entre as partes copiadas apontam para a cópia */
export async function copiar(id: string, muda: Partial<Pick<Pagina, 'nome' | 'pai' | 'modelo'>> & { modelo?: boolean }): Promise<string> {
  const P = [(await bd.paginas.get(id))!, ...(await descendentes(id)).filter(p => !p.lixo)]
  const de = new Map<string, string>(P.map(p => [p.id, novoId()]))
  const M: Mudanca[] = []
  const visoes = []
  const linhas: Linha[] = []
  for (const p of P) {
    if (p.tipo !== 'planilha') continue
    const L = (await bd.linhas.where('[base+ordem]').between([p.id, -Infinity], [p.id, Infinity]).toArray()).filter(l => !l.lixo)
    for (const l of L) de.set(l.id, novoId())
    linhas.push(...L)
    visoes.push(...(await bd.visoes.where('base').equals(p.id).toArray()).filter(v => !v.lixo))
  }
  // A cópia de uma planilha que está no Dinheiro continua lá, atrás do mesmo PIN
  const era = P[0]!.modulo
  const modulo = muda.pai ? moduloDe(muda.pai) : COM_PLANILHAS.find(m => m === era)
  const troca = <T>(x: T): T => JSON.parse(JSON.stringify(x), (_, v) => (typeof v !== 'string' ? v : (de.get(v) ?? (v.includes('[[') ? v.replace(/\[\[([\w-]+)\./g, (m, b) => (de.has(b) ? `[[${de.get(b)}.` : m)) : v)))) as T
  for (const p of P) {
    const { id: _, criado: _c, mod: _m, r: _r, lixo: _l, fav: _f, ...c } = p
    const topo = p.id === id
    M.push({ tabela: 'paginas', id: de.get(p.id)!, campos: { ...troca(c), modelo: undefined, modulo, ...(topo ? { ordem: ordemNova(lojaPaginas.dados, muda.pai), pai: undefined, ...muda } : {}) } })
    const b = p.tipo === 'planilha' && (await bd.bases.get(p.id))
    if (b) M.push({ tabela: 'bases', id: de.get(p.id)!, campos: { colunas: troca(b.colunas), total: b.total && troca(b.total) } })
  }
  for (const l of linhas) M.push({ tabela: 'linhas', id: de.get(l.id)!, campos: { base: de.get(l.base)!, ordem: l.ordem, v: troca(l.v) } })
  for (const v of visoes) {
    const { id: _, criado: _c, mod: _m, r: _r, lixo: _l, ...c } = v
    M.push({ tabela: 'visoes', id: novoId(), campos: { ...c, base: de.get(v.base)! } })
  }
  await gravar(M)
  return de.get(id)!
}

export const tagsDe = (P: Todas) => {
  const T = new Map<string, number>()
  for (const p of P.values()) if (!p.lixo && !p.modelo) for (const t of p.tags ?? []) T.set(t, (T.get(t) ?? 0) + 1)
  return [...T].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
}
export const limpaTag = (s: string) => s.trim().replace(/^#+/, '').replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR').slice(0, 40)
export const acharPagina = (P: Todas, nome: string) => [...P.values()].find(p => !p.lixo && !p.modelo && plano(p.nome) === plano(nome))

// ---- o que está aberto na árvore do lado ----
const CHAVE = 'mesa-arvore'
let abertas: Set<string> = (() => {
  try {
    return new Set(JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as string[])
  } catch {
    return new Set<string>()
  }
})()
const ouvintes = new Set<() => void>()
export function poeAberta(id: string, sim: boolean) {
  if (abertas.has(id) === sim) return
  abertas = new Set(sim ? [...abertas, id] : [...abertas].filter(x => x !== id))
  try {
    localStorage.setItem(CHAVE, JSON.stringify([...abertas].slice(-300)))
  } catch {}
  ouvintes.forEach(f => f())
}
export const useAbertas = () =>
  useSyncExternalStore(
    f => {
      ouvintes.add(f)
      return () => void ouvintes.delete(f)
    },
    () => abertas,
  )

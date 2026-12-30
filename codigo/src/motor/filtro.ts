import { diaDaSemana, diasEntre, somaDias } from '../dados/datas'
import type { Coluna, Grupo, Regra, Visao } from '../dados/esquema'
import { comparar, Data, Erro, mostrar, texto, type Motor, type Um } from './base'
import { plano } from './texto'

/* Filtros combináveis (E, OU e grupos dentro de grupos), ordem por várias colunas e pilhas */
export type Op = 'tem' | 'nao_tem' | 'igual' | 'dif' | 'maior' | 'menor' | 'maior_i' | 'menor_i' | 'vazio' | 'cheio' | 'um_de' | 'nenhum' | 'sim' | 'nao' | 'hoje' | 'passou' | 'prox7' | 'semana' | 'mes'
export const OPS: Record<Op, { nome: string; semValor?: boolean }> = {
  tem: { nome: 'contém' },
  nao_tem: { nome: 'não contém' },
  igual: { nome: 'é igual a' },
  dif: { nome: 'é diferente de' },
  maior: { nome: 'é maior que' },
  menor: { nome: 'é menor que' },
  maior_i: { nome: 'é a partir de' },
  menor_i: { nome: 'é até' },
  um_de: { nome: 'é' },
  nenhum: { nome: 'não é' },
  sim: { nome: 'está marcada', semValor: true },
  nao: { nome: 'está desmarcada', semValor: true },
  hoje: { nome: 'é hoje', semValor: true },
  passou: { nome: 'já passou', semValor: true },
  prox7: { nome: 'é nos próximos 7 dias', semValor: true },
  semana: { nome: 'é nesta semana', semValor: true },
  mes: { nome: 'é neste mês', semValor: true },
  vazio: { nome: 'está vazia', semValor: true },
  cheio: { nome: 'está preenchida', semValor: true },
}
/** Do que a coluna é feita, para saber quais perguntas cabem */
export function feitio(c: Coluna): 'texto' | 'numero' | 'data' | 'caixa' | 'escolha' {
  if (c.tipo === 'numero' || c.tipo === 'moeda') return 'numero'
  if (c.tipo === 'data' || c.fmt === 'data') return 'data'
  if (c.tipo === 'caixa') return 'caixa'
  if (c.tipo === 'escolha' || c.tipo === 'varias') return 'escolha'
  if ((c.tipo === 'formula' || c.tipo === 'resumo') && ['numero', 'moeda', 'porcento'].includes(c.fmt ?? '')) return 'numero'
  if (c.tipo === 'resumo' && c.junta && c.junta.op !== 'lista') return 'numero'
  return 'texto'
}
export const OPS_DE: Record<ReturnType<typeof feitio>, Op[]> = {
  texto: ['tem', 'nao_tem', 'igual', 'dif', 'vazio', 'cheio'],
  numero: ['igual', 'dif', 'maior', 'maior_i', 'menor', 'menor_i', 'vazio', 'cheio'],
  data: ['hoje', 'passou', 'prox7', 'semana', 'mes', 'igual', 'maior_i', 'menor_i', 'vazio', 'cheio'],
  caixa: ['sim', 'nao'],
  escolha: ['um_de', 'nenhum', 'vazio', 'cheio'],
}

type Prova = (i: number) => boolean
function provar(r: Regra, m: Motor, b: string): Prova | null {
  const c = m.coluna(b, r.col)
  if (!c) return null
  const op = r.op as Op
  const v = (i: number): Um => {
    const x = m.valor(b, i, c.id)
    return x instanceof Erro ? null : x
  }
  const vazio = (x: Um) => x === null || x === ''
  if (op === 'vazio') return i => vazio(v(i))
  if (op === 'cheio') return i => !vazio(v(i))
  if (op === 'sim') return i => v(i) === true
  if (op === 'nao') return i => v(i) !== true
  if (op === 'um_de' || op === 'nenhum') {
    const quer = new Set(Array.isArray(r.v) ? r.v : r.v === undefined ? [] : [String(r.v)])
    if (!quer.size) return null
    const p = m.P.get(b)!
    const tem = (i: number) => {
      const x = p.linhas[i]!.v[c.id]
      return Array.isArray(x) ? x.some(y => quer.has(y)) : typeof x === 'string' && quer.has(x)
    }
    return op === 'um_de' ? tem : i => !tem(i)
  }
  if (['hoje', 'passou', 'prox7', 'semana', 'mes'].includes(op)) {
    const h = m.hoje
    const seg = somaDias(h, -((diaDaSemana(h) + 6) % 7))
    const cabe = (d: string) => (op === 'hoje' ? d === h : op === 'passou' ? d < h : op === 'prox7' ? diasEntre(h, d) >= 0 && diasEntre(h, d) < 7 : op === 'semana' ? d >= seg && d <= somaDias(seg, 6) : d.slice(0, 7) === h.slice(0, 7))
    return i => {
      const x = v(i)
      return x instanceof Data ? cabe(x.iso) : typeof x === 'number' && c.fmt === 'data' && cabe(new Data(x).iso)
    }
  }
  if (r.v === undefined || r.v === '') return null
  if (op === 'tem' || op === 'nao_tem') {
    const q = plano(String(r.v))
    return op === 'tem' ? i => plano(texto(v(i))).includes(q) : i => !plano(texto(v(i))).includes(q)
  }
  const alvo: Um = feitio(c) === 'data' && typeof r.v === 'string' ? Data.de(r.v) : typeof r.v === 'number' && c.tipo === 'moeda' ? r.v / 100 : (r.v as string | number)
  const cmp = (i: number) => comparar(v(i), alvo)
  switch (op) {
    case 'igual':
      return i => !vazio(v(i)) && cmp(i) === 0
    case 'dif':
      return i => vazio(v(i)) || cmp(i) !== 0
    case 'maior':
      return i => !vazio(v(i)) && cmp(i) > 0
    case 'menor':
      return i => !vazio(v(i)) && cmp(i) < 0
    case 'maior_i':
      return i => !vazio(v(i)) && cmp(i) >= 0
    case 'menor_i':
      return i => !vazio(v(i)) && cmp(i) <= 0
  }
  return null
}
export const ehGrupo = (x: Regra | Grupo): x is Grupo => 'L' in x
/** Regra incompleta não filtra nada, para a lista não sumir enquanto a pessoa monta o filtro */
function provarGrupo(g: Grupo, m: Motor, b: string): Prova | null {
  const P = g.L.flatMap(x => (ehGrupo(x) ? provarGrupo(x, m, b) : provar(x, m, b)) ?? [])
  if (!P.length) return null
  return g.e === 'e' ? i => P.every(p => p(i)) : i => P.some(p => p(i))
}
export const quantasRegras = (g?: Grupo): number => g?.L.reduce((n, x) => n + (ehGrupo(x) ? quantasRegras(x) : 1), 0) ?? 0

/** Posições das linhas que a visão mostra, já na ordem */
export function escolher(m: Motor, b: string, v: Pick<Visao, 'filtro' | 'ordens'>, busca = ''): number[] {
  const p = m.P.get(b)
  if (!p) return []
  let L = p.linhas.map((_, i) => i)
  const f = v.filtro && provarGrupo(v.filtro, m, b)
  if (f) L = L.filter(f)
  const q = plano(busca.trim()).split(/\s+/).filter(Boolean)
  if (q.length)
    L = L.filter(i => {
      const t = p.base.colunas.map(c => plano(mostrar(m.valor(b, i, c.id), c))).join(' ')
      return q.every(x => t.includes(x))
    })
  const O = (v.ordens ?? []).filter(o => m.coluna(b, o.col))
  if (O.length) {
    const K = O.map(({ col, desc }) => {
      const c = m.coluna(b, col)!
      // Escolha segue a ordem das opções, não o alfabeto: Bronze, Prata, Ouro
      const pos = c.tipo === 'escolha' ? new Map(c.opcoes?.map((o, i) => [o.id, i])) : null
      const A = new Map(L.map(i => [i, pos ? (pos.get(p.linhas[i]!.v[col] as string) ?? null) : m.valor(b, i, col)] as [number, Um]))
      return { A, s: desc ? -1 : 1 }
    })
    const nada = (x: Um) => x === null || x === '' || x instanceof Erro
    L = L.sort((i, j) => {
      for (const { A, s } of K) {
        const x = A.get(i)!
        const y = A.get(j)!
        // Vazio fica sempre no fim, nas duas direções
        if (nada(x) || nada(y)) {
          if (nada(x) && nada(y)) continue
          return nada(x) ? 1 : -1
        }
        const d = comparar(x, y)
        if (d) return d * s
      }
      return i - j
    })
  }
  return L
}

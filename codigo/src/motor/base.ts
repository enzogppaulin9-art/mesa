import { hojeISO } from '../dados/datas'
import { centavosDe, reais } from '../dados/dinheiro'
import type { Base, Coluna, Linha, Valor } from '../dados/esquema'
import { calcular, comparar, compilar, Data, Erro, ErroEscrita, juntar, lerData, lerNumero, numero, texto, um, type Lugar, type No, type Um } from './formula'

/* Calcula as células de uma ou mais planilhas. Cada resultado é guardado até os dados mudarem;
   quando mudam, um Motor novo é feito e só calcula o que a tela pedir. */
export interface Planilha {
  id: string
  nome: string
  base: Base
  linhas: Linha[]
}
const ECO = Symbol('fazendo')

export class Motor {
  private cel = new Map<string, (Um | typeof ECO | undefined)[]>()
  private inteiras = new Map<string, Um[]>()
  private totais = new Map<string, Um | typeof ECO>()
  private somas = new Map<string, Map<No, Um[]>>()
  private cols = new Map<string, Map<string, Coluna>>()
  private onde = new Map<string, Map<string, number>>()
  constructor(
    readonly P: Map<string, Planilha>,
    readonly hoje = hojeISO(),
  ) {}

  coluna(b: string, c: string): Coluna | undefined {
    let m = this.cols.get(b)
    if (!m) this.cols.set(b, (m = new Map(this.P.get(b)?.base.colunas.map(k => [k.id, k]))))
    return m.get(c)
  }
  /** Posição de uma linha na planilha */
  posicao(b: string, id: string): number | undefined {
    let m = this.onde.get(b)
    if (!m) this.onde.set(b, (m = new Map(this.P.get(b)?.linhas.map((l, i) => [l.id, i]))))
    return m.get(id)
  }
  titulo(b: string, i: number): string {
    const p = this.P.get(b)
    const c = p && colTitulo(p.base)
    return c ? texto(this.valor(b, i, c.id)) : ''
  }

  valor(b: string, i: number, c: string): Um {
    const k = b + '.' + c
    let A = this.cel.get(k)
    if (!A) this.cel.set(k, (A = []))
    const ja = A[i]
    if (ja === ECO) return new Erro('Esta conta depende dela mesma.')
    if (ja !== undefined) return ja
    const col = this.coluna(b, c)
    if (!col) return new Erro('Uma coluna usada aqui foi apagada.')
    A[i] = ECO
    let v: Um
    try {
      v = this.conta(b, i, col)
    } catch (e) {
      v = new Erro(e instanceof ErroEscrita ? e.message : 'Não consegui fazer esta conta.')
    }
    A[i] = v
    return v
  }
  private conta(b: string, i: number, col: Coluna): Um {
    const x = this.P.get(b)?.linhas[i]?.v[col.id]
    if (col.tipo === 'formula') {
      const f = typeof x === 'string' && x.startsWith('=') ? x.slice(1) : col.f
      if (!f) return x === undefined ? null : solto(x)
      // ANTERIOR e saldos olham para cima: calcula de cima para baixo, sem empilhar milhares de chamadas
      if (f.includes('ANTERIOR(')) for (let k = Math.max(0, this.cel.get(b + '.' + col.id)!.findIndex(v => v === undefined)); k < i; k++) this.valor(b, k, col.id)
      const v = um(calcular(compilar(f), this.lugar(b, i)))
      return v
    }
    if (col.tipo === 'resumo') return this.junta(b, i, col)
    if (x === undefined) return col.tipo === 'caixa' ? false : null
    switch (col.tipo) {
      case 'moeda':
        return typeof x === 'number' ? x / 100 : null
      case 'data':
        return typeof x === 'string' ? Data.de(x) : null
      case 'escolha':
        return col.opcoes?.find(o => o.id === x)?.nome ?? null
      case 'varias':
        return Array.isArray(x) ? x.flatMap(id => col.opcoes?.find(o => o.id === id)?.nome ?? []).join(', ') || null : null
      case 'relacao':
        return this.ligadas(b, i, col).map(k => this.titulo(col.rel!, k)).join(', ') || null
      default:
        return solto(x)
    }
  }
  /** Posições das linhas para onde esta célula aponta */
  ligadas(b: string, i: number, col: Coluna): number[] {
    const x = this.P.get(b)?.linhas[i]?.v[col.id]
    return col.rel && Array.isArray(x) ? x.flatMap(id => this.posicao(col.rel!, id) ?? []) : []
  }
  private junta(b: string, i: number, col: Coluna): Um {
    const j = col.junta
    const por = j && this.coluna(b, j.por)
    if (!j || por?.tipo !== 'relacao' || !por.rel) return new Erro('Escolha a relação e a coluna deste resumo.')
    const L = this.ligadas(b, i, por)
    if (j.op === 'conta') return L.length
    if (!j.col) return new Erro('Escolha a coluna deste resumo.')
    const V = L.map(k => this.valor(por.rel!, k, j.col!))
    return j.op === 'lista' ? V.map(texto).filter(Boolean).join(', ') || null : V.length || j.op === 'soma' ? juntar(j.op, [V]) : null
  }
  private lugar(b: string, i: number): Lugar {
    return {
      linha: i,
      hoje: this.hoje,
      col: c => (i < 0 ? this.total(b, c) : this.valor(b, i, c)),
      tudo: (o, c) => this.tudo(o ?? b, c),
      celula: (o, c, k) => this.valor(o ?? b, k, c),
      anterior: c => (i > 0 ? this.valor(b, i - 1, c) : null),
      acumulado: no => {
        if (i < 0) return new Erro('ACUMULADO só funciona nas linhas.')
        let m = this.somas.get(b)
        if (!m) this.somas.set(b, (m = new Map()))
        let S = m.get(no)
        if (!S) m.set(no, (S = []))
        for (let k = S.length; k <= i; k++) {
          const antes = k ? S[k - 1]! : 0
          const n = numero(um(calcular(no, this.lugar(b, k))))
          S[k] = antes instanceof Erro ? antes : n instanceof Erro ? n : Math.round(((antes as number) + n) * 1e9) / 1e9
        }
        return S[i]!
      },
      total: (o, c) => this.total(o ?? b, c),
    }
  }
  tudo(b: string, c: string): Um[] {
    const k = b + '.' + c
    const ja = this.inteiras.get(k)
    if (ja) return ja
    const p = this.P.get(b)
    if (!p) return [new Erro('A planilha usada nesta conta foi apagada.')]
    if (!this.coluna(b, c)) return [new Erro('Uma coluna usada aqui foi apagada.')]
    let limpa = true
    const L = p.linhas.map((_, i) => {
      if (this.cel.get(k)?.[i] === ECO) limpa = false
      return this.valor(b, i, c)
    })
    if (limpa) this.inteiras.set(k, L)
    return L
  }
  total(b: string, c: string): Um {
    const k = b + '.' + c
    const ja = this.totais.get(k)
    if (ja === ECO) return new Erro('Esta conta depende dela mesma.')
    if (ja !== undefined) return ja
    const f = this.P.get(b)?.base.total?.[c]
    if (f === undefined) return null
    this.totais.set(k, ECO)
    let v: Um
    try {
      v = f.startsWith('=') ? um(calcular(compilar(f.slice(1)), this.lugar(b, -1))) : f
    } catch (e) {
      v = new Erro(e instanceof ErroEscrita ? e.message : 'Não consegui fazer esta conta.')
    }
    this.totais.set(k, v)
    return v
  }
}
const solto = (x: Valor): Um => (Array.isArray(x) ? x.join(', ') : x)

// Nas planilhas dos módulos, o que dá nome à linha nem sempre é um texto
const TITULOS: Record<string, string> = { 'm-treinos': 'tipo', 'm-series': 'ex', 'm-praticas': 'musica', 'm-focos': 'sobre', 'm-atendimentos': 'cliente', 'm-blocos': 'texto', 'm-marcas': 'habito', 'm-folgas': 'motivo', 'm-progresso': 'meta', 'm-semanas': 'data' }
export const colTitulo = (b: Base) => (TITULOS[b.id] ? b.colunas.find(c => c.id === TITULOS[b.id]) : undefined) ?? b.colunas.find(c => c.tipo === 'texto') ?? b.colunas[0]!

/** Planilhas que esta precisa ter à mão para calcular */
export function vizinhas(b: Base): string[] {
  const S = new Set<string>()
  const f = (s?: string) => {
    for (const m of (s ?? '').matchAll(/\[\[([\w-]+)\.[\w-]+\]\]/g)) S.add(m[1]!)
  }
  for (const c of b.colunas) {
    f(c.f)
    if (c.rel) S.add(c.rel)
  }
  Object.values(b.total ?? {}).forEach(f)
  S.delete(b.id)
  return [...S]
}
/** As fórmulas de uma linha só também podem citar outra planilha */
export function vizinhasDasLinhas(b: Base, L: Linha[]): string[] {
  const F = b.colunas.filter(c => c.tipo === 'formula').map(c => c.id)
  if (!F.length) return []
  const S = new Set<string>()
  for (const l of L)
    for (const c of F) {
      const x = l.v[c]
      if (typeof x === 'string' && x.startsWith('=')) for (const m of x.matchAll(/\[\[([\w-]+)\.[\w-]+\]\]/g)) S.add(m[1]!)
    }
  S.delete(b.id)
  return [...S]
}

// ---- mostrar e ler ----
const numeroBr = (n: number, casas?: number) => n.toLocaleString('pt-BR', casas === undefined ? { maximumFractionDigits: 4 } : { minimumFractionDigits: casas, maximumFractionDigits: casas })
export function mostrar(v: Um, c: Coluna): string {
  if (v === null || v instanceof Erro) return v ? v.msg : ''
  if (typeof v === 'number' || (v instanceof Data && c.fmt && !['auto', 'data', 'texto'].includes(c.fmt))) {
    const n = v instanceof Data ? v.n : v
    const f = c.tipo === 'moeda' ? 'moeda' : c.fmt
    if (f === 'moeda') return reais(Math.round(n * 100))
    if (f === 'porcento') return numeroBr(n * 100, c.casas ?? (Math.abs(n * 100 - Math.round(n * 100)) < 1e-9 ? 0 : 1)) + '%'
    if (f === 'data') return texto(new Data(n))
    return numeroBr(n, c.casas)
  }
  return texto(v)
}
export const NUMERICO = new Set<Coluna['tipo']>(['numero', 'moeda'])
export const aDireita = (v: Um, c: Coluna) => c.tipo === 'numero' || c.tipo === 'moeda' || typeof v === 'number'
/** O que aparece no campo ao editar */
export function paraEditar(v: Valor | undefined, c: Coluna): string {
  if (v === undefined) return ''
  if (typeof v === 'number') return c.tipo === 'moeda' ? (v / 100).toFixed(2).replace('.', ',') : c.fmt === 'porcento' ? String(Number((v * 100).toPrecision(12))).replace('.', ',') : String(v).replace('.', ',')
  return Array.isArray(v) ? v.join(', ') : String(v)
}
const SIM = /^(sim|s|x|✓|✔|1|true|verdadeiro|feito|ok)$/i
const NAO = /^(não|nao|n|0|false|falso|)$/i

/** Lê o que foi digitado ou colado. undefined esvazia; null é "não serve para esta coluna" */
export function lerCelula(s: string, c: Coluna, novaOpcao?: (nome: string) => string | null): Valor | undefined | null {
  const t = s.trim()
  if (!t) return undefined
  const opcao = (nome: string) => c.opcoes?.find(o => o.nome.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'))?.id ?? novaOpcao?.(nome) ?? null
  switch (c.tipo) {
    case 'numero': {
      const n = lerNumero(t)
      return n === null ? null : c.fmt === 'porcento' && !t.includes('%') ? n / 100 : n
    }
    case 'moeda': {
      const neg = /^\(.*\)$|^-|-\s*R\$/.test(t)
      const n = centavosDe(t.replace(/[()-]/g, ''))
      const l = n === null ? lerNumero(t) : null
      return n !== null ? (neg ? -n : n) : l === null ? null : Math.round(l * 100)
    }
    case 'data':
      return lerData(t)?.iso ?? null
    case 'caixa':
      return SIM.test(t) ? true : NAO.test(t) ? undefined : null
    case 'escolha':
      return opcao(t.slice(0, 200))
    case 'varias': {
      const L = t.split(/\s*[,;]\s*/).filter(Boolean).flatMap(x => opcao(x.slice(0, 200)) ?? [])
      return L.length ? [...new Set(L)] : null
    }
    case 'relacao':
    case 'formula':
    case 'resumo':
      return null
    default:
      return s
  }
}
export { comparar, Data, Erro, texto, type Um }

import type { Coluna, Formato, Linha, Opcao, Tipo, Valor } from '../dados/esquema'
import type { Mudanca } from '../dados/gravar'
import { novoId } from '../dados/relogio'
import { lerCelula, Motor, type Planilha } from '../motor/base'
import { comparar, Data, Erro, guardarFormula, lerData, lerNumero, texto, type Um } from '../motor/formula'
import { colunaDe, faixaDe, type Aba, type Cel, type Faixa } from './xlsx'

/* Transforma um arquivo do Excel ou CSV em planilhas da Mesa: acha cada tabela dentro das abas,
   descobre o tipo das colunas e traduz as fórmulas. Depois confere cada conta com o valor do arquivo. */
export interface ColImp {
  id: string
  /** Coluna no arquivo; -1 é a coluna criada com os títulos dos grupos */
  c: number
  nome: string
  usa: boolean
  tipo: Tipo
  fmt?: Formato
  opcoes?: string[]
  exemplos: string[]
  /** Quantas células têm fórmula no arquivo */
  formulas: number
  /** Saldo digitado à mão que dá para calcular: soma desta outra coluna */
  saldo?: { de: string; fora: { linha: number; tinha: number; daria: number }[] }
}
export interface Tab {
  id: string
  aba: string
  nome: string
  usa: boolean
  linhas: number[]
  total?: number
  /** Linhas que eram só um título no meio da tabela: título de cada linha de dados */
  grupos: Map<number, string>
  colunas: ColImp[]
}
export interface Lido {
  abas: Aba[]
  tabelas: Tab[]
  /** Textos soltos, por aba */
  notas: { aba: string; usa: boolean; blocos: string[][] }[]
}

export const nomeLimpo = (s: string) => s.replace(/\[/g, '(').replace(/\]/g, ')').replace(/\s+/g, ' ').trim().slice(0, 120)
const cheia = (c: Cel | undefined): c is Cel => !!c && (c.v !== null || !!c.f)
const escrito = (c: Cel | undefined): string => (!c || c.v === null ? '' : c.fmt === 'data' && typeof c.v === 'number' ? texto(new Data(c.v)) : texto(c.v))

export function abaDeTabela(nome: string, L: string[][]): Aba {
  return { nome, cel: L.map(l => l.map(v => (v.trim() ? { v } : undefined))), mescladas: [], listas: [], oculta: false }
}

export function detectar(abas: Aba[]): Lido {
  const tabelas: Tab[] = []
  const notas: Lido['notas'] = []
  for (const a of abas) {
    if (a.oculta) continue
    const daAba: Tab[] = []
    const soltas: string[][] = []
    const N = a.cel.length
    const cols = (l: number) => (a.cel[l] ?? []).flatMap((c, i) => (cheia(c) ? [i] : []))
    let titulo = ''
    for (let l = 0; l < N; ) {
      if (!cols(l).length) {
        l++
        continue
      }
      let fim = l
      while (fim < N && cols(fim).length) fim++
      // O cabeçalho é a primeira linha com dois ou mais textos e algo embaixo
      let cab = l
      while (cab < fim && !(cols(cab).length >= 2 && cols(cab).every(c => typeof a.cel[cab]![c]!.v === 'string' && !a.cel[cab]![c]!.f && String(a.cel[cab]![c]!.v).length <= 90) && cab + 1 < fim)) cab++
      const antes = Array.from({ length: cab - l }, (_, i) => l + i)
      const anterior = daAba.at(-1)
      if (cab === fim && anterior && antes.every(x => cols(x).length >= 2 && cols(x).every(c => anterior.colunas.some(k => k.c === c)))) {
        // Pedaço sem cabeçalho depois de uma linha em branco: é a continuação da tabela de cima
        anterior.linhas.push(...antes)
      } else {
        const t = antes.map(x => cols(x).map(c => escrito(a.cel[x]![c])).join(' '))
        if (cab === fim) {
          if (t.length === 1 && t[0]!.length < 120) titulo = t[0]!
          else if (t.length) soltas.push(t)
        } else {
          if (t.length > 1 || (t.length && daAba.length === 0)) soltas.push(t)
          daAba.push(tabela(a, cab, fim, (daAba.length ? (t[0] ?? titulo) : '') || (daAba.length ? `${a.nome} ${daAba.length + 1}` : a.nome)))
          titulo = ''
        }
      }
      l = fim
    }
    for (const t of daAba) terminar(a, t)
    tabelas.push(...daAba.filter(t => t.linhas.length || t.colunas.length > 1))
    if (soltas.length) notas.push({ aba: a.nome, usa: true, blocos: soltas })
  }
  return { abas, tabelas, notas }
}

function tabela(a: Aba, cab: number, fim: number, nome: string): Tab {
  const usadas = new Set<string>()
  const ultima = Math.max(...Array.from({ length: fim - cab }, (_, i) => (a.cel[cab + i] ?? []).length))
  const colunas: ColImp[] = []
  for (let c = 0; c < ultima; c++) {
    const h = a.cel[cab]?.[c]
    const tem = cheia(h) || Array.from({ length: fim - cab }, (_, i) => a.cel[cab + i]?.[c]).some(cheia)
    if (!tem) continue
    let n = nomeLimpo(escrito(h)) || `Coluna ${c + 1}`
    for (let i = 2; usadas.has(n.toLowerCase()); i++) n = `${n.replace(/ \d+$/, '')} ${i}`
    usadas.add(n.toLowerCase())
    colunas.push({ id: novoId(), c, nome: n, usa: true, tipo: 'texto', exemplos: [], formulas: 0 })
  }
  return { id: novoId(), aba: a.nome, nome: nomeLimpo(nome.replace(/\s*\([^)]*\)?\s*$/, '')) || a.nome, usa: true, linhas: Array.from({ length: fim - cab - 1 }, (_, i) => cab + 1 + i), grupos: new Map(), colunas }
}

/** Depois de achar todas as linhas: separa títulos no meio, linha de total e tipos */
function terminar(a: Aba, t: Tab) {
  const quantas = (l: number) => t.colunas.filter(k => cheia(a.cel[l]?.[k.c])).length
  const larga = (l: number) => a.mescladas.some(m => m.l1 <= l && m.l2 >= l && m.c2 - m.c1 >= 2)
  // Só o que é texto de verdade: em CSV, a data do dia também chega como texto
  const letreiros = (l: number) => t.colunas.flatMap(k => {
    const c = a.cel[l]?.[k.c]
    return typeof c?.v === 'string' && !c.f && c.v.trim() && lerData(c.v) === null ? [{ c: k.c, v: c.v }] : []
  })
  // Título de grupo: quase tudo vazio e um texto comprido, em uma tabela de várias colunas
  const ehTitulo = (l: number) => {
    if (t.colunas.length < 4 || quantas(l) > 2) return false
    const s = letreiros(l)
    return s.length === 1 && (larga(l) || s[0]!.v.length > 24)
  }
  const T = t.linhas.filter(ehTitulo)
  if (T.length && (T.length > 1 || T[0] === t.linhas[0])) {
    const S = new Set(T)
    let atual = ''
    // O título em que a pessoa também marcou algo (um "Feito" no dia inteiro) ainda é título: está na mesma coluna
    // e tem o mesmo feitio dos outros. O que ela marcou vai junto, no fim
    const feitio = (x: { c: number; v: string }) => `${x.c}|${x.v.replace(/\p{L}+/gu, 'a').replace(/\d+/g, '0')}`
    const iguais = new Set(T.map(l => feitio(letreiros(l)[0]!)))
    const nome = new Map(T.map(l => [l, letreiros(l)[0]!.v]))
    for (const l of t.linhas) {
      if (S.has(l) || quantas(l) > 3) continue
      const X = letreiros(l)
      if (X.length < 2 || X[0]!.v.length <= 24 || !iguais.has(feitio(X[0]!))) continue
      S.add(l)
      nome.set(l, X.map(x => x.v).join(' · '))
    }
    for (const l of t.linhas) {
      if (S.has(l)) atual = nome.get(l)!
      else if (atual) t.grupos.set(l, atual)
    }
    t.linhas = t.linhas.filter(l => !S.has(l))
  }
  const u = t.linhas.at(-1)
  if (u !== undefined && t.linhas.length > 1 && /^(total|totais|soma|total geral)\b/i.test(escrito(a.cel[u]?.[t.colunas[0]!.c]).trim())) {
    t.total = u
    t.linhas.pop()
  }
  for (const k of t.colunas) tipar(a, t, k)
  if (t.grupos.size) t.colunas.push({ id: novoId(), c: -1, nome: t.colunas.some(k => k.nome === 'Grupo') ? 'Grupo do dia' : 'Grupo', usa: true, tipo: 'texto', exemplos: [...new Set(t.grupos.values())].slice(0, 3), formulas: 0 })
  acharSaldo(a, t)
}
const DINHEIRO = /valor|saldo|pre[çc]o|gasto|custo|receita|despesa|r\$|pago|total \(r/i

function tipar(a: Aba, t: Tab, k: ColImp) {
  const C = t.linhas.map(l => a.cel[l]?.[k.c]).filter(cheia)
  k.formulas = C.filter(c => c.f).length
  k.exemplos = [...new Set(C.map(escrito).filter(Boolean))].slice(0, 3)
  const V = C.filter(c => c.v !== null)
  const fmt = (['data', 'porcento', 'moeda'] as const).find(f => V.length && V.filter(c => c.fmt === f).length > V.length / 2) ?? (V.length ? undefined : C.find(c => c.fmt)?.fmt)
  if (k.formulas > C.length / 2) {
    k.tipo = 'formula'
    k.fmt = fmt ?? 'auto'
    return
  }
  const lista = a.listas.find(x => x.opcoes?.length && x.faixas.some(f => k.c >= f.c1 && k.c <= f.c2 && t.linhas.some(l => l >= f.l1 && l <= f.l2)))
  const S = V.map(escrito)
  const unicos = [...new Set(S.map(s => s.trim()))]
  if (lista && unicos.every(u => u.length <= 200) && unicos.filter(u => !lista.opcoes!.includes(u)).length <= unicos.length / 2) {
    k.tipo = 'escolha'
    k.opcoes = [...new Set([...lista.opcoes!, ...unicos])]
    return
  }
  if (!V.length) return
  const todos = (f: (c: Cel) => boolean) => V.every(f)
  if (todos(c => typeof c.v === 'boolean')) return void (k.tipo = 'caixa')
  if (todos(c => (typeof c.v === 'number' ? c.fmt === 'data' && c.v > 366 : lerData(String(c.v)) !== null))) return void (k.tipo = 'data')
  if (todos(c => typeof c.v === 'boolean' || /^(sim|s|não|nao|n|true|false|verdadeiro|falso|x|✓|✔)$/i.test(String(c.v).trim()))) return void (k.tipo = 'caixa')
  // Código com zero na frente não é número
  const num = (c: Cel) => typeof c.v === 'number' || (typeof c.v === 'string' && !/^\s*0\d/.test(c.v) && c.v.trim().length < 16 && lerNumero(c.v.replace(/^\s*-\s*R\$/, 'R$')) !== null)
  if (todos(num) && fmt !== 'data') {
    k.tipo = fmt === 'moeda' || S.some(s => s.includes('R$')) || (DINHEIRO.test(k.nome) && fmt !== 'porcento') ? 'moeda' : 'numero'
    if (k.tipo === 'numero' && (fmt === 'porcento' || S.every(s => s.includes('%')))) k.fmt = 'porcento'
    return
  }
  if (todos(c => /^https?:\/\/\S+$/i.test(String(c.v)))) return void (k.tipo = 'link')
  // Poucos valores que se repetem viram escolha; com nome de situação ou tipo, basta uma repetição
  const classe = /^(status|situa|estado|categoria|tipo|classe|forma|prioridade)/i.test(k.nome.trim())
  if (unicos.length <= 15 && unicos.every(u => u.length <= 40) && (V.length >= 8 ? unicos.length <= V.length / 3 : classe && unicos.length < V.length)) {
    k.tipo = 'escolha'
    k.opcoes = unicos
  }
}
/** Saldo digitado: cada linha é a de cima mais o valor. Tolera poucas linhas erradas e diz quais */
function acharSaldo(a: Aba, t: Tab) {
  const N = t.colunas.filter(k => k.c >= 0 && (k.tipo === 'numero' || k.tipo === 'moeda'))
  const n = (k: ColImp, l: number) => {
    const v = a.cel[l]?.[k.c]?.v
    return typeof v === 'number' ? v : typeof v === 'string' ? (lerNumero(v) ?? NaN) : NaN
  }
  if (t.linhas.length < 4) return
  for (const s of N)
    for (const m of N) {
      if (s === m || s.c < m.c) continue
      const fora: NonNullable<ColImp['saldo']>['fora'] = []
      let certos = 0
      for (let i = 0; i < t.linhas.length; i++) {
        const l = t.linhas[i]!
        const antes = i ? n(s, t.linhas[i - 1]!) : 0
        if (Math.abs(antes + n(m, l) - n(s, l)) < 0.005) certos++
        else fora.push({ linha: l, tinha: n(s, l) - antes, daria: n(m, l) })
      }
      if (certos >= t.linhas.length * 0.7 && certos >= 3 && fora.every(f => Number.isFinite(f.tinha) && Number.isFinite(f.daria))) {
        s.saldo = { de: m.id, fora }
        s.tipo = 'formula'
        s.fmt = m.tipo === 'moeda' ? 'moeda' : 'numero'
      }
    }
}

// ---- tradução das fórmulas ----
class NaoCabe extends Error {}
const TERMO = /"(?:[^"]|"")*"|(?:('(?:[^']|'')+'|[A-Za-zÀ-ÿ_][\wÀ-ÿ.]*)!)?(\$?[A-Z]{1,3}\$?\d{1,7}(?::\$?[A-Z]{1,3}\$?\d{1,7})?|\$?[A-Z]{1,3}:\$?[A-Z]{1,3})(?![\w(.])/g

class Tradutor {
  private mapa = new Map<string, { t: Tab; k: ColImp }[]>()
  constructor(private L: Lido) {
    for (const t of L.tabelas) for (const k of t.colunas) if (k.c >= 0) this.mapa.set(`${t.aba}|${k.c}`, [...(this.mapa.get(`${t.aba}|${k.c}`) ?? []), { t, k }])
  }
  private aba = (n: string) => this.L.abas.find(a => a.nome === n)
  private cel = (aba: string, l: number, c: number) => this.aba(aba)?.cel[l]?.[c]
  private achar(aba: string, l: number, c: number) {
    return (this.mapa.get(`${aba}|${c}`) ?? []).find(x => x.t.linhas.includes(l) || x.t.total === l)
  }
  private vale(x: { t: Tab; k: ColImp }) {
    if (!x.t.usa || !x.k.usa) throw new NaoCabe('usa uma coluna que ficou de fora')
  }
  /** Fórmula de uma célula, no formato que a Mesa guarda */
  traduzir(f: string, t: Tab, l: number, c: number): string {
    const aqui = t.total === l
    // Soma que cresce linha a linha é saldo
    const s = f.replace(/\bSUM\(\s*\$?([A-Z]{1,3})\$?(\d+):\$?([A-Z]{1,3})\$?(\d+)\s*\)/g, (m, a, x, b, y) => {
      const k = a === b && +y - 1 === l && +x - 1 <= t.linhas[0]! && t.colunas.find(k => k.c === colunaDe(a))
      return k && k.usa && !aqui && k.c !== c ? `ACUMULADO([[${k.id}]])` : m
    })
    const r = s.replace(TERMO, (m, aba: string | undefined, onde: string | undefined) => {
      if (!onde) return m
      const outra = aba ? aba.replace(/^'|'$/g, '').replace(/''/g, "'") : t.aba
      if (aba && !this.aba(outra)) throw new NaoCabe('usa outro arquivo')
      const inteira = /^\$?([A-Z]{1,3}):\$?([A-Z]{1,3})$/.exec(onde)
      if (inteira) return this.coluna(outra, { c1: colunaDe(inteira[1]!), c2: colunaDe(inteira[2]!), l1: 0, l2: 1e7 })
      const x = faixaDe(onde)!
      return onde.includes(':') ? this.faixa(outra, x, t, l) : this.uma(outra, x.l1, x.c1, t, l)
    })
    if (/[{}#]|\[\d+\]/.test(r.replace(/"[^"]*"/g, ''))) throw new NaoCabe('usa um recurso que a Mesa não tem')
    return guardarFormula(r, () => {
      throw new NaoCabe('usa uma tabela do Excel')
    }, true)
  }
  private uma(aba: string, l: number, c: number, t: Tab, aqui: number): string {
    const x = this.achar(aba, l, c)
    if (!x) {
      const v = this.cel(aba, l, c)
      if (v?.f) throw new NaoCabe('usa uma conta que está fora das tabelas')
      return this.fixo(v)
    }
    this.vale(x)
    if (x.t === t && l === aqui) return `[[${x.k.id}]]`
    if (x.t.total === l) return `TOTAL([[${x.t.id}.${x.k.id}]])`
    const i = x.t.linhas.indexOf(l)
    if (x.t === t && i === t.linhas.indexOf(aqui) - 1 && t.total !== aqui) return `ANTERIOR([[${x.k.id}]])`
    // Outra linha: acha pelo nome dela, para a conta continuar certa se a ordem mudar
    for (const k of x.t.colunas) {
      if (k.c < 0 || !k.usa || k.formulas) continue
      const V = x.t.linhas.map(n => this.cel(aba, n, k.c))
      const esta = V[i]
      if (!esta || esta.v === null || V.filter(v => escrito(v).toLowerCase() === escrito(esta).toLowerCase()).length > 1) continue
      return `PROCX(${this.fixo(esta)},[[${x.t.id}.${k.id}]],[[${x.t.id}.${x.k.id}]])`
    }
    throw new NaoCabe('usa uma linha sem nome próprio')
  }
  private fixo(v: Cel | undefined): string {
    if (!v || v.v === null) return '""'
    if (typeof v.v === 'number' && v.fmt === 'data') {
      const [y, m, d] = new Data(v.v).iso.split('-').map(Number)
      return `DATE(${y},${m},${d})`
    }
    return typeof v.v === 'number' ? (v.v < 0 ? `(${v.v})` : String(v.v)) : typeof v.v === 'boolean' ? (v.v ? 'TRUE' : 'FALSE') : `"${v.v.replace(/"/g, '""')}"`
  }
  private faixa(aba: string, x: Faixa, t: Tab, aqui: number): string {
    if (x.l1 === x.l2 && x.c1 !== x.c2) return Array.from({ length: x.c2 - x.c1 + 1 }, (_, i) => this.uma(aba, x.l1, x.c1 + i, t, aqui)).join(',')
    return this.coluna(aba, x)
  }
  private coluna(aba: string, x: Faixa): string {
    if (x.c1 !== x.c2) throw new NaoCabe('soma várias colunas de uma vez')
    const T = (this.mapa.get(`${aba}|${x.c1}`) ?? []).filter(y => y.t.linhas.some(l => l >= x.l1 && l <= x.l2))
    if (T.length !== 1) throw new NaoCabe(T.length ? 'junta mais de uma tabela' : 'usa um lugar vazio da planilha')
    const y = T[0]!
    this.vale(y)
    if (y.t.linhas.some(l => l < x.l1 || l > x.l2)) throw new NaoCabe('usa só um pedaço da coluna')
    return `[[${y.t.id}.${y.k.id}]]`
  }
}

// ---- montar ----
export interface Conferencia {
  formulas: number
  iguais: number
  /** Contas que mudam com o dia de hoje e por isso não batem com o arquivo */
  dia: number
  diferentes: { tab: string; linha: number; coluna: string; tinha: string; deu: string }[]
  /** Fórmulas que não couberam: ficou o valor que estava no arquivo */
  valores: { tab: string; coluna: string; porque: string; quantas: number }[]
  /** Valores que não servem para o tipo escolhido */
  perdidos: { tab: string; coluna: string; quantos: number }[]
}
export interface Pronto {
  planilhas: Planilha[]
  conferencia: Conferencia
  linhas: number
}
const cor = (i: number) => i % 8
const CORES: Record<string, number> = { feito: 1, concluído: 1, concluido: 1, ok: 1, falhou: 7, atrasado: 7, pulado: 5, pendente: 5 }
export const opcoesDe = (L: string[]): Opcao[] => L.map((nome, i) => ({ id: novoId(), nome: nome.slice(0, 200), cor: CORES[nome.toLowerCase()] ?? cor(i) }))

export function valorDe(c: Cel | undefined, k: Coluna, novaOpcao?: (n: string) => string | null): Valor | undefined | null {
  if (!c || c.v === null || c.v === '') return undefined
  if (typeof c.v === 'number') {
    if (k.tipo === 'numero') return c.v
    if (k.tipo === 'moeda') return Math.round(c.v * 100)
    if (k.tipo === 'data') return c.v > 0 && c.v < 2958466 ? new Data(c.v).iso : null
    if (k.tipo === 'caixa') return c.v ? true : undefined
  }
  if (typeof c.v === 'boolean' && k.tipo === 'caixa') return c.v || undefined
  return lerCelula(escrito(c), k, novaOpcao)
}

export function montar(L: Lido, hoje?: string): Pronto {
  const T = L.tabelas.filter(t => t.usa && t.colunas.some(k => k.usa))
  const trad = new Tradutor(L)
  const conf: Conferencia = { formulas: 0, iguais: 0, dia: 0, diferentes: [], valores: [], perdidos: [] }
  const P = new Map<string, Planilha>()
  const provas: { t: Tab; l: number; i: number; k: ColImp; cel: Cel }[] = []
  let linhas = 0
  for (const t of T) {
    const aba = L.abas.find(a => a.nome === t.aba)!
    const K = t.colunas.filter(k => k.usa)
    const colunas: Coluna[] = K.map(k => {
      const c: Coluna = { id: k.id, nome: k.nome, tipo: k.tipo }
      if (k.fmt && ['numero', 'formula'].includes(k.tipo)) c.fmt = k.fmt
      if (k.tipo === 'escolha' || k.tipo === 'varias') c.opcoes = opcoesDe(k.opcoes ?? [])
      if (k.saldo && k.tipo === 'formula') c.f = `ACUMULADO([[${k.saldo.de}]])`
      return c
    })
    const v: Linha['v'][] = t.linhas.map(() => ({}))
    const total: Record<string, string> = {}
    K.forEach((k, n) => {
      const c = colunas[n]!
      let perdidos = 0
      const nova = (nome: string) => {
        const o = { id: novoId(), nome, cor: cor(c.opcoes!.length) }
        if (c.opcoes!.length >= 500) return null
        c.opcoes!.push(o)
        return o.id
      }
      const F = new Map<string, number[]>()
      const falhas = new Map<string, number>()
      t.linhas.forEach((l, i) => {
        if (k.c < 0) {
          const g = t.grupos.get(l)
          if (g) v[i]![k.id] = g
          return
        }
        const cel = aba.cel[l]?.[k.c]
        if (!cheia(cel) || (k.saldo && k.tipo === 'formula')) return
        if (k.tipo === 'formula' && cel.f) {
          try {
            const f = trad.traduzir(cel.f, t, l, k.c)
            F.set(f, [...(F.get(f) ?? []), i])
            if (!cel.erro) provas.push({ t, l, i, k, cel })
            return
          } catch (e) {
            const m = e instanceof NaoCabe ? e.message : 'usa uma função que a Mesa não tem'
            falhas.set(m, (falhas.get(m) ?? 0) + 1)
          }
        }
        const x = k.tipo === 'formula' ? (typeof cel.v === 'string' && cel.v.startsWith('=') ? ' ' + cel.v : (cel.v ?? undefined)) : valorDe(cel, c, c.opcoes ? nova : undefined)
        if (x === null) perdidos++
        else if (x !== undefined) v[i]![k.id] = x
      })
      // A fórmula da coluna é a que mais se repete; as outras ficam só na linha delas
      const maior = [...F].sort((a, b) => b[1].length - a[1].length)[0]
      if (maior && (maior[1].length > 1 || t.linhas.length === 1)) c.f = maior[0]
      for (const [f, I] of F) if (f !== c.f) for (const i of I) v[i]![k.id] = '=' + f
      for (const [porque, quantas] of falhas) conf.valores.push({ tab: t.nome, coluna: k.nome, porque, quantas })
      if (perdidos) conf.perdidos.push({ tab: t.nome, coluna: k.nome, quantos: perdidos })
      if (t.total !== undefined && k.c >= 0) {
        const cel = aba.cel[t.total]?.[k.c]
        if (cheia(cel)) {
          try {
            total[k.id] = cel.f ? '=' + trad.traduzir(cel.f, t, t.total, k.c) : escrito(cel)
            if (cel.f && !cel.erro) provas.push({ t, l: t.total, i: -1, k, cel })
          } catch (e) {
            total[k.id] = escrito(cel)
            conf.valores.push({ tab: t.nome, coluna: k.nome, porque: e instanceof NaoCabe ? e.message : 'usa uma função que a Mesa não tem', quantas: 1 })
          }
        }
      }
    })
    linhas += v.length
    const reg = { criado: 1, mod: 1 }
    P.set(t.id, {
      id: t.id,
      nome: t.nome,
      base: { ...reg, id: t.id, colunas, ...(Object.keys(total).length ? { total } : {}) },
      linhas: v.map((x, i) => ({ ...reg, id: novoId(), base: t.id, ordem: i, v: x })),
    })
  }
  const m = new Motor(P, hoje)
  const doDia = dependeDeHoje(P)
  for (const { t, l, i, k, cel } of provas) {
    conf.formulas++
    const deu: Um = i < 0 ? m.total(t.id, k.id) : m.valor(t.id, i, k.id)
    if (bate(cel, deu)) conf.iguais++
    else if (doDia.has(`${t.id}.${k.id}`)) conf.dia++
    else conf.diferentes.push({ tab: t.nome, linha: l + 1, coluna: k.nome, tinha: escrito(cel), deu: texto(deu) })
  }
  return { planilhas: [...P.values()], conferencia: conf, linhas }
}
function bate(cel: Cel, deu: Um): boolean {
  if (deu instanceof Erro) return false
  const n = deu instanceof Data ? deu.n : typeof deu === 'number' ? deu : null
  if (typeof cel.v === 'number') return n !== null ? Math.abs(n - cel.v) <= 1e-7 * Math.max(1, Math.abs(cel.v)) : (deu === null || deu === '') && cel.v === 0
  if (cel.v === null || cel.v === '') return deu === null || deu === '' || n === 0
  return comparar(cel.v, deu) === 0 || texto(cel.v) === texto(deu)
}
/** Colunas cujo resultado muda com o dia, direto ou por meio de outra coluna */
function dependeDeHoje(P: Map<string, Planilha>): Set<string> {
  const S = new Set<string>()
  const F: [string, string, string][] = []
  for (const p of P.values())
    for (const c of p.base.colunas) {
      for (const f of [c.f, p.base.total?.[c.id], ...p.linhas.map(l => l.v[c.id]).filter(x => typeof x === 'string' && x.startsWith('='))]) if (typeof f === 'string') F.push([p.id, c.id, f])
    }
  for (let mudou = true; mudou; ) {
    mudou = false
    for (const [b, c, f] of F) {
      const k = `${b}.${c}`
      if (S.has(k)) continue
      if (f.includes('HOJE(') || [...f.matchAll(/\[\[(?:([\w-]+)\.)?([\w-]+)\]\]/g)].some(m => S.has(`${m[1] ?? b}.${m[2]}`))) {
        S.add(k)
        mudou = true
      }
    }
  }
  return S
}

/** Tudo que precisa ser gravado: uma pasta com o nome do arquivo, as planilhas e os textos dentro */
export function gravaveis(L: Lido, p: Pronto, arquivo: string, ordem: number): { M: Mudanca[]; abrir: string } {
  const M: Mudanca[] = []
  const notas = L.notas.filter(n => n.usa)
  const junta = p.planilhas.length + notas.length > 1
  const pai = junta ? novoId() : undefined
  if (pai) M.push({ tabela: 'paginas', id: pai, campos: { nome: arquivo.slice(0, 200), tipo: 'texto', ordem } })
  p.planilhas.forEach((x, i) => {
    M.push({ tabela: 'paginas', id: x.id, campos: { nome: (junta ? x.nome : arquivo).slice(0, 200), tipo: 'planilha', pai, ordem: junta ? i : ordem } })
    M.push({ tabela: 'bases', id: x.id, campos: { colunas: x.base.colunas, total: x.base.total } })
    M.push(...x.linhas.map(l => ({ tabela: 'linhas', id: l.id, campos: { base: l.base, ordem: l.ordem, v: l.v } }) as Mudanca))
    M.push(...visoesDe(x, L.tabelas.find(t => t.id === x.id)))
  })
  notas.forEach((n, i) => {
    const blocos = n.blocos.flatMap(b => b.map((t, j) => ({ id: novoId(), type: j || b.length === 1 ? 'paragraph' : 'heading', props: j || b.length === 1 ? {} : { level: 2 }, content: [{ type: 'text', text: t, styles: {} }], children: [] })))
    M.push({ tabela: 'paginas', id: novoId(), campos: { nome: `${n.aba}: notas`.slice(0, 200), tipo: 'texto', pai, ordem: 100 + i, blocos, texto: n.blocos.flat().join('\n') } })
  })
  return { M, abrir: pai ?? p.planilhas[0]?.id ?? '' }
}
function visoesDe(x: Planilha, t: Tab | undefined): Mudanca[] {
  const C = x.base.colunas
  const grupo = t?.colunas.find(k => k.c < 0 && k.usa)?.id
  const V: Mudanca[] = [{ tabela: 'visoes', id: novoId(), campos: { base: x.id, nome: 'Tabela', jeito: 'tabela', ordem: 0, ...(grupo ? { por: grupo, ocultas: [grupo] } : {}) } }]
  const data = C.find(c => c.tipo === 'data')
  const pilha = C.find(c => c.tipo === 'escolha' && /status|situa|estado/i.test(c.nome))
  if (x.linhas.length >= 5 && data) V.push({ tabela: 'visoes', id: novoId(), campos: { base: x.id, nome: 'Calendário', jeito: 'calendario', ordem: 1, por: data.id } })
  if (x.linhas.length >= 5 && pilha) V.push({ tabela: 'visoes', id: novoId(), campos: { base: x.id, nome: 'Quadro', jeito: 'quadro', ordem: 2, por: pilha.id } })
  return V
}

// ---- trazer linhas para uma planilha que já existe ----
/** Para cada coluna do arquivo: o id da coluna da Mesa, 'nova' ou '' para deixar de fora */
export type Mapa = Record<string, string>
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
export const combinar = (t: Tab, b: Coluna[]): Mapa => {
  const livres = b.filter(c => !['formula', 'resumo', 'relacao'].includes(c.tipo))
  return Object.fromEntries(t.colunas.map(k => [k.id, livres.find(c => semAcento(c.nome) === semAcento(k.nome))?.id ?? (b.some(c => semAcento(c.nome) === semAcento(k.nome)) || k.c < 0 ? '' : 'nova')]))
}
export interface Anexado {
  colunas: Coluna[]
  linhas: Linha['v'][]
  iguais: number
  perdidos: { coluna: string; quantos: number }[]
}
export function anexar(L: Lido, t: Tab, b: Coluna[], mapa: Mapa, jaTem: Linha[], pularIguais: boolean): Anexado {
  const aba = L.abas.find(a => a.nome === t.aba)!
  const colunas = b.map(c => ({ ...c }))
  const linhas: Linha['v'][] = t.linhas.map(() => ({}))
  const perdidos: Anexado['perdidos'] = []
  for (const k of t.colunas) {
    const alvo = mapa[k.id]
    if (!alvo) continue
    let c = colunas.find(x => x.id === alvo)
    if (alvo === 'nova') {
      const tipo = k.tipo === 'formula' ? ({ data: 'data', moeda: 'moeda', porcento: 'numero', numero: 'numero', texto: 'texto', auto: 'texto' } as const)[k.fmt ?? 'auto'] : k.tipo
      c = { id: k.id, nome: k.nome, tipo, ...(k.opcoes ? { opcoes: opcoesDe(k.opcoes) } : {}), ...(tipo === 'numero' && k.fmt === 'porcento' ? { fmt: 'porcento' as const } : {}) }
      colunas.push(c)
    }
    if (!c) continue
    const C = c
    if (C.opcoes || ['escolha', 'varias'].includes(C.tipo)) C.opcoes = [...(C.opcoes ?? [])]
    let n = 0
    t.linhas.forEach((l, i) => {
      const x = k.c < 0 ? t.grupos.get(l) : valorDe(aba.cel[l]?.[k.c], C, C.opcoes && (nome => {
        if (C.opcoes!.length >= 500) return null
        const o = { id: novoId(), nome: nome.slice(0, 200), cor: C.opcoes!.length % 8 }
        C.opcoes!.push(o)
        return o.id
      }))
      if (x === null) n++
      else if (x !== undefined) linhas[i]![C.id] = x
    })
    if (n) perdidos.push({ coluna: k.nome, quantos: n })
  }
  const cheias = linhas.filter(v => Object.keys(v).length)
  if (!pularIguais) return { colunas, linhas: cheias, iguais: 0, perdidos }
  const usa = [...new Set(cheias.flatMap(v => Object.keys(v)))].sort()
  const chave = (v: Linha['v']) => JSON.stringify(usa.map(k => v[k] ?? null))
  // Cada linha que já existe só segura uma igual: duas compras iguais no arquivo continuam duas
  const conta = new Map<string, number>()
  for (const l of jaTem) conta.set(chave(l.v), (conta.get(chave(l.v)) ?? 0) + 1)
  const novas = cheias.filter(v => {
    const n = conta.get(chave(v)) ?? 0
    if (n) conta.set(chave(v), n - 1)
    return !n
  })
  return { colunas, linhas: novas, iguais: cheias.length - novas.length, perdidos }
}

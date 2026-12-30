import { dataDe, diaDaSemana, diasEntre, isoDe, montaDia, somaDias, somaMeses } from '../dados/datas'

/* Fórmulas da Mesa. Aceita os nomes em português e em inglês, com ; ou , separando.
   [Coluna] é o valor desta linha; [Planilha].[Coluna] é a coluna inteira.
   Em SOMA([Valor]) e nas contas com condição, a coluna sozinha também vale inteira. */

/** Dia como número, para somar e subtrair. É a mesma contagem do Excel */
export class Data {
  constructor(readonly n: number) {}
  static de = (iso: string) => new Data(diasEntre('1899-12-30', iso))
  get iso() {
    return somaDias('1899-12-30', Math.floor(this.n))
  }
}
export class Erro {
  constructor(readonly msg: string) {}
}
export type Um = number | string | boolean | null | Data | Erro
export type Val = Um | Um[]

export type No =
  | { t: 'v'; v: Um }
  | { t: 'col'; c: string }
  | { t: 'tudo'; b: string | null; c: string }
  | { t: 'op'; op: string; a: No; b: No }
  | { t: 'neg'; a: No }
  | { t: 'pct'; a: No }
  | { t: 'f'; f: string; a: No[] }

// ---- texto em pedaços ----
type Peca = { k: 'num' | 'txt' | 'nome' | 'op' | 'ref'; s: string; c?: string; b?: string; n?: number; de: number }
const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export class ErroEscrita extends Error {}

function pecas(s: string, guardada: boolean): Peca[] {
  // Vírgula colada entre dois números é decimal, a não ser que o texto use vírgula para separar
  const sem = s.replace(/"(?:[^"]|"")*"|\[[^\]]*\]/g, m => ' '.repeat(m.length))
  const ingles = !guardada && !sem.includes(';') && /(^|[^\d]),|,(?!\d)|\d,\d+,/.test(sem)
  const R: Peca[] = []
  let i = 0
  const casa = (r: RegExp) => {
    r.lastIndex = i
    const m = r.exec(s)
    if (m) i = r.lastIndex
    return m
  }
  while (i < s.length) {
    const de = i
    let m: RegExpExecArray | null
    if (casa(/\s+/y)) continue
    if ((m = casa(/"((?:[^"]|"")*)"/y))) R.push({ k: 'txt', s: m[1]!.replace(/""/g, '"'), de })
    else if ((m = casa(/\[\[(?:([\w-]+)\.)?([\w-]+)\]\]/y))) R.push({ k: 'ref', s: m[0], b: m[1], c: m[2], de })
    else if ((m = casa(/\[([^\][]+)\](?:\s*[.!]\s*\[([^\][]+)\])?/y))) R.push({ k: 'ref', s: m[0], b: m[2] === undefined ? undefined : m[1]!.trim(), c: (m[2] ?? m[1]!).trim(), de })
    else if ((m = casa(ingles || guardada ? /\d+(?:\.\d+)?|\.\d+/y : /\d+(?:[.,]\d+)?|[.,]\d+/y))) R.push({ k: 'num', s: m[0], n: Number(m[0].replace(',', '.')), de })
    else if ((m = casa(/<=|>=|<>|!=|[≤≥≠=<>+\-−–*×/÷^&%();,]/y))) {
      const o = { '≤': '<=', '≥': '>=', '≠': '<>', '!=': '<>', '−': '-', '–': '-', '×': '*', '÷': '/', ',': ';' }[m[0]] ?? m[0]
      if (m[0] === ',' && !ingles && !guardada) throw new ErroEscrita('Use ponto e vírgula ( ; ) para separar as partes.')
      R.push({ k: 'op', s: o, de })
    } else if ((m = casa(/[A-Za-zÀ-ÿ_][\wÀ-ÿ.]*/y))) R.push({ k: 'nome', s: m[0], de })
    else if ('“”'.includes(s[i]!)) throw new ErroEscrita('Troque as aspas curvas “ ” por aspas retas " ".')
    else throw new ErroEscrita(s[i] === '"' ? 'Faltou fechar as aspas.' : s[i] === '[' ? 'Faltou fechar o colchete de uma coluna.' : `Não entendi "${s[i]}".`)
  }
  return R
}

/** Troca nomes por ids (para guardar) */
export function guardarFormula(texto: string, acha: (base: string | undefined, col: string) => string, excel = false): string {
  const s = texto.trim().replace(/^=/, '')
  const P = pecas(s, excel)
  const g = P.map((p, i) =>
    p.k === 'ref'
      ? p.s.startsWith('[[')
        ? p.s
        : `[[${acha(p.b, p.c!)}]]`
      : p.k === 'txt'
        ? `"${p.s.replace(/"/g, '""')}"`
        : p.k === 'num'
          ? String(p.n)
          : p.k === 'nome' && P[i + 1]?.s === '('
            ? nomeBonito(p.s)
            : p.s,
  )
  let junto = ''
  P.forEach((p, i) => {
    const antes = P[i - 1]
    const sinal = p.k === 'op' && FORCA[p.s] && antes && (antes.k !== 'op' || antes.s === ')' || antes.s === '%')
    junto += sinal ? ` ${g[i]} ` : p.s === ';' && p.k === 'op' ? '; ' : g[i]
  })
  compilar(junto)
  return junto
}
/** Troca ids por nomes (para mostrar e editar) */
export function mostrarFormula(guardada: string, nome: (base: string | undefined, col: string) => string): string {
  return guardada.replace(/"(?:[^"]|"")*"|\[\[(?:([\w-]+)\.)?([\w-]+)\]\]|(\d)\.(\d)/g, (m, b, c, d1, d2) => (c ? nome(b, c) : d1 ? `${d1},${d2}` : m))
}
export const refsDe = (guardada: string): { b?: string; c: string }[] =>
  [...guardada.replace(/"(?:[^"]|"")*"/g, '').matchAll(/\[\[(?:([\w-]+)\.)?([\w-]+)\]\]/g)].map(m => ({ b: m[1], c: m[2]! }))

// ---- árvore ----
const FORCA: Record<string, number> = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 }
const prontas = new Map<string, No>()
export function compilar(guardada: string): No {
  const ja = prontas.get(guardada)
  if (ja) return ja
  const P = pecas(guardada, true)
  let i = 0
  const e = (s: string) => P[i]?.k === 'op' && P[i]!.s === s
  const pede = (s: string) => {
    if (!e(s)) throw new ErroEscrita(s === ')' ? 'Faltou fechar um parêntese.' : `Faltou "${s}".`)
    i++
  }
  const exp = (min: number): No => {
    let a = unario()
    for (;;) {
      const o = P[i]
      const f = o?.k === 'op' ? FORCA[o.s] : undefined
      if (!f || f < min) return a
      i++
      a = { t: 'op', op: o!.s, a, b: exp(f + 1) }
    }
  }
  const unario = (): No => {
    if (e('-')) return i++, { t: 'neg', a: unario() }
    if (e('+')) return i++, unario()
    let a = atomo()
    while (e('%')) i++, (a = { t: 'pct', a })
    return a
  }
  const atomo = (): No => {
    const p = P[i++]
    if (!p) throw new ErroEscrita('A fórmula parou no meio.')
    if (p.k === 'num') return { t: 'v', v: p.n! }
    if (p.k === 'txt') return { t: 'v', v: p.s }
    if (p.k === 'ref') return p.b ? { t: 'tudo', b: p.b, c: p.c! } : { t: 'col', c: p.c! }
    if (p.k === 'op' && p.s === '(') {
      const a = exp(1)
      pede(')')
      return a
    }
    if (p.k === 'op') throw new ErroEscrita(`Faltou algo antes de "${p.s}".`)
    const k = NOMES[chave(p.s)]
    if (!e('(')) {
      if (k === 'VERDADEIRO' || k === 'FALSO') return { t: 'v', v: k === 'VERDADEIRO' }
      throw new ErroEscrita(`Não entendi "${p.s}". Nome de coluna vai entre colchetes, e texto entre aspas.`)
    }
    if (!k) throw new ErroEscrita(`A função ${p.s.toUpperCase()} não existe aqui.`)
    i++
    const a: No[] = []
    if (!e(')'))
      do {
        a.push(e(';') || e(')') ? { t: 'v', v: null } : exp(1))
      } while (e(';') && ++i)
    pede(')')
    const F = FUNCOES[k]!
    if (a.length < F.min || a.length > F.max) throw new ErroEscrita(`${k} precisa de ${F.min === F.max ? F.min : F.max === Infinity ? `${F.min} ou mais` : `${F.min} a ${F.max}`} ${F.max === 1 ? 'parte' : 'partes'} entre parênteses.`)
    return { t: 'f', f: k, a: a.map((x, n) => (x.t === 'col' && F.inteira?.(n, a.length) ? { t: 'tudo', b: null, c: x.c } : x)) }
  }
  if (!P.length) throw new ErroEscrita('A fórmula está vazia.')
  const a = exp(1)
  if (P[i]) throw new ErroEscrita(P[i]!.s === ')' ? 'Tem um parêntese fechando a mais.' : `Não entendi a partir de "${P[i]!.s}".`)
  if (prontas.size > 2000) prontas.clear()
  prontas.set(guardada, a)
  return a
}

// ---- contas ----
export interface Lugar {
  /** Valor de uma coluna nesta linha */
  col(c: string): Um
  /** Coluna inteira; b null é esta planilha */
  tudo(b: string | null, c: string): Um[]
  /** Uma célula de qualquer linha */
  celula(b: string | null, c: string, i: number): Um
  anterior(c: string): Um
  acumulado(no: No): Um
  total(b: string | null, c: string): Um
  linha: number
  hoje: string
}
const vazio = (v: Um) => v === null || v === ''
export function numero(v: Um): number | Erro {
  if (typeof v === 'number') return v
  if (v instanceof Data) return v.n
  if (v instanceof Erro) return v
  if (typeof v === 'boolean') return v ? 1 : 0
  if (vazio(v)) return 0
  const n = lerNumero(v as string)
  return n ?? lerData(v as string)?.n ?? new Erro(`"${(v as string).slice(0, 40)}" não é um número.`)
}
export function lerNumero(s: string): number | null {
  const t = s.trim().replace(/^R\$\s*/, '').replace(/[\s\u00a0]/g, '')
  const m = /^(-?)(\d{1,3}(?:\.\d{3})+|\d+)?(?:,(\d+))?(%?)$/.exec(t) ?? /^(-?)(\d+)?(?:\.(\d+))?(%?)$/.exec(t)
  if (!m || (!m[2] && !m[3])) return null
  const n = Number(`${m[1]}${(m[2] ?? '0').replace(/\./g, '')}.${m[3] ?? 0}`)
  return m[4] ? n / 100 : n
}
export function lerData(s: string): Data | null {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(s.trim())
  if (m) {
    const iso = montaDia(m[3]!.length === 2 ? 2000 + +m[3]! : +m[3]!, +m[2]!, +m[1]!)
    return iso ? Data.de(iso) : null
  }
  const k = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(s.trim())
  const iso = k && montaDia(+k[1]!, +k[2]!, +k[3]!)
  return iso ? Data.de(iso) : null
}
export const br = (iso: string) => iso.split('-').reverse().join('/')
export function texto(v: Um): string {
  if (v === null) return ''
  if (typeof v === 'string') return v
  if (typeof v === 'number') return Number.isFinite(v) ? String(Number(v.toPrecision(12))).replace('.', ',') : '∞'
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não'
  return v instanceof Data ? br(v.iso) : v.msg
}
const verdade = (v: Um): boolean | Erro => (typeof v === 'boolean' ? v : v instanceof Erro ? v : typeof v === 'string' && v && lerNumero(v) === null ? new Erro('Esperava sim ou não.') : numero(v) !== 0)

/** Negativo, zero ou positivo. Texto não liga para maiúscula; número vem antes de texto, como no Excel */
export function comparar(a: Um, b: Um): number {
  const n = (v: Um) => (typeof v === 'number' ? v : v instanceof Data ? v.n : null)
  if (a === null && b === null) return 0
  if (a === null) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0
  if (b === null) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0
  const x = n(a)
  const y = n(b)
  if (x !== null && y !== null) return Math.abs(x - y) < 1e-9 ? 0 : x - y
  if (typeof a === 'string' && typeof b === 'string') return a.localeCompare(b, 'pt-BR', { sensitivity: 'accent', numeric: true })
  const peso = (v: Um) => (n(v) !== null ? 0 : typeof v === 'string' ? 1 : 2)
  return peso(a) - peso(b) || Number(a) - Number(b)
}
function conta(op: string, a: Um, b: Um): Um {
  if (a instanceof Erro) return a
  if (b instanceof Erro) return b
  if (op === '&') return texto(a) + texto(b)
  if (FORCA[op] === 1) {
    const c = comparar(a, b)
    return op === '=' ? c === 0 : op === '<>' ? c !== 0 : op === '<' ? c < 0 : op === '>' ? c > 0 : op === '<=' ? c <= 0 : c >= 0
  }
  const x = numero(a)
  const y = numero(b)
  if (x instanceof Erro) return x
  if (y instanceof Erro) return y
  if (op === '/' && y === 0) return new Erro('Não dá para dividir por zero.')
  const n = op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : op === '/' ? x / y : x ** y
  if (!Number.isFinite(n)) return new Erro('O resultado é grande demais.')
  // Data mais dias é data; data menos data é número de dias
  if ((op === '+' && a instanceof Data !== b instanceof Data) || (op === '-' && a instanceof Data && !(b instanceof Data))) return new Data(n)
  return n
}
const espalha = (a: Val, b: Val, f: (x: Um, y: Um) => Um): Val => {
  if (!Array.isArray(a) && !Array.isArray(b)) return f(a, b)
  const n = Math.max(Array.isArray(a) ? a.length : 0, Array.isArray(b) ? b.length : 0)
  return Array.from({ length: n }, (_, i) => f(Array.isArray(a) ? (a[i] ?? null) : a, Array.isArray(b) ? (b[i] ?? null) : b))
}
export function calcular(no: No, L: Lugar): Val {
  switch (no.t) {
    case 'v':
      return no.v
    case 'col':
      return L.col(no.c)
    case 'tudo':
      return L.tudo(no.b, no.c)
    case 'op':
      return espalha(calcular(no.a, L), calcular(no.b, L), (x, y) => conta(no.op, x, y))
    case 'neg':
      return espalha(calcular(no.a, L), null, x => conta('*', x instanceof Data ? x.n : x, -1))
    case 'pct':
      return espalha(calcular(no.a, L), 100, (x, y) => conta('/', x, y))
    case 'f': {
      const F = FUNCOES[no.f]!
      if (F.preguica) return F.preguica(no.a, L)
      return F.faz!(no.a.map(a => calcular(a, L)), L)
    }
  }
}
export const um = (v: Val): Um => (Array.isArray(v) ? (v.length === 1 ? v[0]! : v.length ? new Erro('Esta conta devolve uma lista. Use SOMA, MÁXIMO ou outra que junte os valores.') : null) : v)

// ---- condições ("Feito", ">10", "a*") ----
const chaveIgual = (v: Um): string => {
  if (v === null || v === '') return 'v'
  if (typeof v === 'number') return 'n' + Number(v.toPrecision(12))
  if (v instanceof Data) return 'n' + v.n
  if (typeof v === 'boolean') return v ? 'sim' : 'nao'
  if (v instanceof Erro) return 'e'
  const n = lerNumero(v) ?? lerData(v)?.n
  return n === null || n === undefined ? 't' + v.toLocaleLowerCase('pt-BR') : 'n' + n
}
const indices = new WeakMap<Um[], Map<string, number[]>>()
const indice = (A: Um[]) => {
  let m = indices.get(A)
  if (!m) {
    indices.set(A, (m = new Map()))
    for (let i = 0; i < A.length; i++) {
      const k = chaveIgual(A[i]!)
      const l = m.get(k)
      if (l) l.push(i)
      else m.set(k, [i])
    }
  }
  return m
}
function condicao(c: Um): { igual: string } | { testa: (v: Um) => boolean } {
  if (typeof c !== 'string') return { igual: chaveIgual(c) }
  const m = /^(<=|>=|<>|=|<|>)?([\s\S]*)$/.exec(c)!
  const op = m[1] ?? '='
  const alvo = m[2]!
  const curinga = /[*?]/.test(alvo) && new RegExp('^' + alvo.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[\\s\\S]*').replace(/\?/g, '[\\s\\S]') + '$', 'i')
  if (op === '=') return curinga ? { testa: v => typeof v === 'string' && curinga.test(v) } : { igual: chaveIgual(alvo) }
  if (op === '<>') {
    const k = chaveIgual(alvo)
    return { testa: v => (curinga ? !(typeof v === 'string' && curinga.test(v)) : chaveIgual(v) !== k) }
  }
  const n = lerNumero(alvo) ?? lerData(alvo)?.n ?? null
  return {
    testa: v => {
      if (v === null || v instanceof Erro) return false
      const x = typeof v === 'number' ? v : v instanceof Data ? v.n : null
      if ((n === null) !== (x === null)) return false
      const d = n === null ? comparar(v, alvo) : x! - n
      return op === '<' ? d < 0 : op === '>' ? d > 0 : op === '<=' ? d <= 0 : d >= 0
    },
  }
}
/** Posições que passam em todas as condições (coluna, condição, coluna, condição...) */
function filtra(P: Val[]): number[] {
  const iguais: number[][] = []
  const testes: [Um[], (v: Um) => boolean][] = []
  let tam = 0
  for (let i = 0; i < P.length; i += 2) {
    const A = lista(P[i]!)
    tam = Math.max(tam, A.length)
    const c = condicao(um(P[i + 1]!))
    if ('igual' in c) {
      const l = indice(A).get(c.igual)
      if (!l) return []
      iguais.push(l)
      if (iguais.length > 1 || P.length > 2) testes.push([A, v => chaveIgual(v) === c.igual])
    } else testes.push([A, c.testa])
  }
  const L = iguais.length ? iguais.reduce((a, b) => (b.length < a.length ? b : a)) : Array.from({ length: tam }, (_, i) => i)
  return testes.length ? L.filter(i => testes.every(([A, t]) => t(A[i] ?? null))) : L
}
const lista = (v: Val): Um[] => (Array.isArray(v) ? v : [v])

const erroEm = (L: Um[]) => L.find(v => v instanceof Erro) as Erro | undefined
/** Só os números de verdade de uma lista. Texto solto escrito como parte da fórmula também conta se for número */
function numeros(A: Val[]): { N: number[]; data: boolean } | Erro {
  const N: number[] = []
  let data = false
  for (const a of A) {
    if (Array.isArray(a)) {
      const e = erroEm(a)
      if (e) return e
      for (const v of a)
        if (typeof v === 'number') N.push(v)
        else if (v instanceof Data) N.push(v.n), (data = true)
    } else {
      if (vazio(a)) continue
      const n = numero(a)
      if (n instanceof Erro) return n
      if (a instanceof Data) data = true
      N.push(n)
    }
  }
  return { N, data }
}
const soma = (N: number[]) => {
  const s = N.reduce((a, b) => a + b, 0)
  return Math.abs(s) < 1e13 ? Math.round(s * 1e9) / 1e9 : s
}
const OPS: Record<string, (N: number[]) => number | Erro> = {
  soma,
  media: N => (N.length ? soma(N) / N.length : new Erro('Não há números para a média.')),
  min: N => N.reduce((a, b) => Math.min(a, b), N.length ? Infinity : 0),
  max: N => N.reduce((a, b) => Math.max(a, b), N.length ? -Infinity : 0),
  mediana: N => {
    if (!N.length) return new Erro('Não há números para a mediana.')
    const O = [...N].sort((a, b) => a - b)
    const m = O.length >> 1
    return O.length % 2 ? O[m]! : (O[m - 1]! + O[m]!) / 2
  },
}
export function juntar(op: string, A: Val[]): Um {
  const r = numeros(A)
  if (r instanceof Erro) return r
  const n = OPS[op]!(r.N)
  return typeof n === 'number' && r.data && op !== 'soma' ? new Data(n) : n
}
const comSe =
  (op: string) =>
  (A: Val[]): Um => {
    const V = lista(A[0]!)
    return juntar(op, [filtra(A.slice(1)).map(i => V[i] ?? null)])
  }
const seSimples =
  (op: string) =>
  ([r, c, s]: Val[]): Um =>
    comSe(op)([s ?? r!, r!, c!])

// ---- funções ----
interface Funcao {
  min: number
  max: number
  /** Partes em que uma coluna sozinha vale a coluna inteira */
  inteira?: (n: number, quantas: number) => boolean
  faz?: (a: Val[], L: Lugar) => Val
  preguica?: (a: No[], L: Lugar) => Val
}
const N1 = (f: (n: number, ...r: number[]) => number | Erro): ((a: Val[]) => Val) =>
  a => {
    const R = a.slice(1).map(x => numero(um(x)))
    return espalha(a[0]!, null, x => {
      const n = numero(x)
      const e = n instanceof Erro ? n : erroEm(R)
      if (e) return e
      const v = f(n as number, ...(R as number[]))
      return typeof v === 'number' && !Number.isFinite(v) ? new Erro('Esta conta não tem resultado.') : v
    })
  }
const T1 = (f: (s: string, ...r: Um[]) => Um) => (a: Val[]): Val => espalha(a[0]!, null, x => (x instanceof Erro ? x : f(texto(x), ...a.slice(1).map(um))))
const D1 = (f: (iso: string, ...r: number[]) => Um) => (a: Val[]): Val => {
  const R = a.slice(1).map(x => numero(um(x)))
  return espalha(a[0]!, null, x => {
    if (vazio(x)) return new Erro('A data está vazia.')
    const n = numero(x)
    const e = n instanceof Erro ? new Erro('Esperava uma data.') : erroEm(R)
    return e ?? f(new Data(n as number).iso, ...(R as number[]))
  })
}
const sozinha = (_: number, q: number) => q === 1
const agrega = (op: string): Funcao => ({ min: 1, max: Infinity, inteira: sozinha, faz: a => juntar(op, a) })
const logica = (todos: boolean): Funcao => ({
  min: 1,
  max: Infinity,
  faz: a => {
    let r = todos
    for (const v of a.flatMap(lista)) {
      const b = verdade(v)
      if (b instanceof Erro) return b
      if (b !== todos) r = b
    }
    return r
  },
})
const arred = (f: (n: number) => number) =>
  N1((n, c = 0) => {
    const k = 10 ** c
    return f(Number((n * k).toPrecision(14))) / k
  })
const semanaIso = (iso: string) => {
  const qui = somaDias(iso, 3 - ((diaDaSemana(iso) + 6) % 7))
  return 1 + Math.floor(diasEntre(qui.slice(0, 4) + '-01-01', qui) / 7)
}

const FUNCOES: Record<string, Funcao> = {
  SOMA: agrega('soma'),
  'MÉDIA': agrega('media'),
  'MÍNIMO': agrega('min'),
  'MÁXIMO': agrega('max'),
  MEDIANA: agrega('mediana'),
  'CONT.NÚM': { min: 1, max: Infinity, inteira: sozinha, faz: a => a.flatMap(lista).filter(v => typeof v === 'number' || v instanceof Data).length },
  'CONT.VALORES': { min: 1, max: Infinity, inteira: sozinha, faz: a => a.flatMap(lista).filter(v => !vazio(v)).length },
  'CONTAR.VAZIO': { min: 1, max: 1, inteira: sozinha, faz: a => lista(a[0]!).filter(vazio).length },
  'CONT.ÚNICOS': { min: 1, max: 1, inteira: sozinha, faz: a => new Set(lista(a[0]!).filter(v => !vazio(v)).map(chaveIgual)).size },
  'CONT.SE': { min: 2, max: 2, inteira: n => n === 0, faz: a => filtra(a).length },
  'CONT.SES': { min: 2, max: Infinity, inteira: n => n % 2 === 0, faz: a => (a.length % 2 ? new Erro('Falta a condição de uma das colunas.') : filtra(a).length) },
  SOMASE: { min: 2, max: 3, inteira: n => n !== 1, faz: seSimples('soma') },
  SOMASES: { min: 3, max: Infinity, inteira: n => n === 0 || n % 2 === 1, faz: comSe('soma') },
  'MÉDIASE': { min: 2, max: 3, inteira: n => n !== 1, faz: seSimples('media') },
  'MÉDIASES': { min: 3, max: Infinity, inteira: n => n === 0 || n % 2 === 1, faz: comSe('media') },
  'MÁXIMOSES': { min: 3, max: Infinity, inteira: n => n === 0 || n % 2 === 1, faz: comSe('max') },
  'MÍNIMOSES': { min: 3, max: Infinity, inteira: n => n === 0 || n % 2 === 1, faz: comSe('min') },
  SOMARPRODUTO: {
    min: 1,
    max: Infinity,
    faz: a => {
      const L = a.map(lista)
      const T = Math.max(...L.map(l => l.length))
      let s = 0
      for (let i = 0; i < T; i++) {
        let p = 1
        for (const l of L) {
          const v = l.length === 1 && T > 1 ? l[0]! : (l[i] ?? null)
          const n = L.length > 1 && typeof v === 'string' ? 0 : numero(v)
          if (n instanceof Erro) return n
          p *= n
        }
        s += p
      }
      return s
    },
  },
  SE: {
    min: 2,
    max: 3,
    preguica: ([c, s, n], L) => {
      const v = calcular(c!, L)
      if (Array.isArray(v)) {
        const S = calcular(s!, L)
        const N = n ? calcular(n, L) : false
        return v.map((x, i) => {
          const b = verdade(x)
          const e = b instanceof Erro ? b : b ? S : N
          return Array.isArray(e) ? (e[i] ?? null) : e
        })
      }
      const b = verdade(v)
      return b instanceof Erro ? b : b ? calcular(s!, L) : n ? calcular(n, L) : false
    },
  },
  SES: {
    min: 2,
    max: Infinity,
    preguica: (a, L) => {
      for (let i = 0; i + 1 < a.length; i += 2) {
        const b = verdade(um(calcular(a[i]!, L)))
        if (b instanceof Erro) return b
        if (b) return calcular(a[i + 1]!, L)
      }
      return new Erro('Nenhuma das condições bateu.')
    },
  },
  SEERRO: {
    min: 1,
    max: 2,
    preguica: ([a, b], L) => {
      const v = calcular(a!, L)
      return Array.isArray(v) ? v : v instanceof Erro ? (b ? calcular(b, L) : null) : v
    },
  },
  E: logica(true),
  OU: logica(false),
  'NÃO': { min: 1, max: 1, faz: a => espalha(a[0]!, null, x => {
    const b = verdade(x)
    return b instanceof Erro ? b : !b
  }) },
  ESCOLHER: {
    min: 2,
    max: Infinity,
    preguica: ([q, ...a], L) => {
      const n = numero(um(calcular(q!, L)))
      if (n instanceof Erro) return n
      const x = a[Math.floor(n) - 1]
      return x ? calcular(x, L) : new Erro(`ESCOLHER não tem a opção ${texto(n)}.`)
    },
  },
  PROCX: {
    min: 3,
    max: 4,
    inteira: p => p === 1 || p === 2,
    // Só calcula a linha achada: a coluna da resposta pode depender desta mesma célula em outras linhas
    preguica: ([q, k, r, n], L) => {
      const i = indice(lista(calcular(k!, L))).get(chaveIgual(um(calcular(q!, L))))?.[0]
      if (i === undefined) return n ? calcular(n, L) : new Erro(`Não achei "${texto(um(calcular(q!, L)))}".`)
      return r!.t === 'tudo' ? L.celula(r!.b, r!.c, i) : (lista(calcular(r!, L))[i] ?? null)
    },
  },
  ARRED: { min: 1, max: 2, faz: arred(n => Math.sign(n) * Math.round(Math.abs(n))) },
  'ARREDONDAR.PARA.CIMA': { min: 1, max: 2, faz: arred(n => Math.sign(n) * Math.ceil(Math.abs(n))) },
  'ARREDONDAR.PARA.BAIXO': { min: 1, max: 2, faz: arred(n => Math.trunc(n)) },
  INT: { min: 1, max: 1, faz: N1(Math.floor) },
  ABS: { min: 1, max: 1, faz: N1(Math.abs) },
  RAIZ: { min: 1, max: 1, faz: N1(Math.sqrt) },
  'POTÊNCIA': { min: 2, max: 2, faz: N1((n, p) => n ** p!) },
  MOD: { min: 2, max: 2, faz: N1((n, d) => (d ? n - d * Math.floor(n / d) : new Erro('Não dá para dividir por zero.'))) },
  HOJE: { min: 0, max: 0, faz: (_, L) => Data.de(L.hoje) },
  DATA: { min: 3, max: 3, faz: a => {
    const [y, m, d] = a.map(x => numero(um(x)))
    const e = [y, m, d].find(x => x instanceof Erro)
    return (e as Erro) ?? Data.de(isoDe(new Date(y as number, (m as number) - 1, d as number, 12)))
  } },
  DIA: { min: 1, max: 1, faz: D1(i => +i.slice(8)) },
  'MÊS': { min: 1, max: 1, faz: D1(i => +i.slice(5, 7)) },
  ANO: { min: 1, max: 1, faz: D1(i => +i.slice(0, 4)) },
  'DIA.DA.SEMANA': { min: 1, max: 2, faz: D1((i, t = 1) => (t === 1 ? diaDaSemana(i) + 1 : t === 2 ? ((diaDaSemana(i) + 6) % 7) + 1 : (diaDaSemana(i) + 6) % 7)) },
  'NÚMSEMANA': { min: 1, max: 2, faz: D1(semanaIso) },
  DIAS: { min: 2, max: 2, faz: ([a, b]) => espalha(a!, b!, (x, y) => {
    const r = conta('-', x, y)
    return r instanceof Data ? r.n : r
  }) },
  DATAM: { min: 2, max: 2, faz: D1((i, n) => Data.de(somaMeses(i, n!))) },
  'FIMMÊS': { min: 2, max: 2, faz: D1((i, n) => Data.de(somaMeses(i.slice(0, 8) + '01', n!, 31))) },
  TEXTO: { min: 2, max: 2, faz: ([v, f]) => espalha(v!, null, x => (x instanceof Erro ? x : formatar(x, texto(um(f!))))) },
  CONCATENAR: { min: 1, max: Infinity, faz: a => erroEm(a.flatMap(lista)) ?? a.flatMap(lista).map(texto).join('') },
  UNIRTEXTO: { min: 3, max: Infinity, inteira: q => q > 1, faz: ([s, p, ...a]) => a.flatMap(lista).map(texto).filter(x => x || !verdade(um(p!))).join(texto(um(s!))) },
  'NÚM.CARACT': { min: 1, max: 1, faz: T1(s => s.length) },
  ESQUERDA: { min: 1, max: 2, faz: T1((s, n) => s.slice(0, Number(n ?? 1))) },
  DIREITA: { min: 1, max: 2, faz: T1((s, n) => (Number(n ?? 1) ? s.slice(-Number(n ?? 1)) : '')) },
  'EXT.TEXTO': { min: 3, max: 3, faz: T1((s, i, n) => s.substr(Math.max(0, Number(i) - 1), Number(n))) },
  'MAIÚSCULA': { min: 1, max: 1, faz: T1(s => s.toLocaleUpperCase('pt-BR')) },
  'MINÚSCULA': { min: 1, max: 1, faz: T1(s => s.toLocaleLowerCase('pt-BR')) },
  ARRUMAR: { min: 1, max: 1, faz: T1(s => s.trim().replace(/\s+/g, ' ')) },
  SUBSTITUIR: { min: 3, max: 3, faz: T1((s, a, b) => (texto(a!) ? s.split(texto(a!)).join(texto(b!)) : s)) },
  VALOR: { min: 1, max: 1, faz: a => espalha(a[0]!, null, numero) },
  'ÉCÉL.VAZIA': { min: 1, max: 1, faz: a => espalha(a[0]!, null, vazio) },
  'ÉNÚM': { min: 1, max: 1, faz: a => espalha(a[0]!, null, x => typeof x === 'number' || x instanceof Data) },
  VERDADEIRO: { min: 0, max: 0, faz: () => true },
  FALSO: { min: 0, max: 0, faz: () => false },
  /** Soma desta linha e de todas acima. Serve para saldo */
  ACUMULADO: { min: 1, max: 1, preguica: ([a], L) => L.acumulado(a!) },
  /** O valor da mesma coluna na linha de cima */
  ANTERIOR: { min: 1, max: 1, preguica: ([a], L) => (a!.t === 'col' ? L.anterior(a!.c) : new Erro('ANTERIOR recebe só o nome de uma coluna.')) },
  /** O que está na linha do total */
  TOTAL: { min: 1, max: 1, inteira: () => true, preguica: ([a], L) => (a!.t === 'tudo' ? L.total(a!.b, a!.c) : new Erro('TOTAL recebe só o nome de uma coluna.')) },
  LINHA: { min: 0, max: 0, faz: (_, L) => L.linha + 1 },
}
const INGLES: Record<string, string> = {
  SUM: 'SOMA', AVERAGE: 'MÉDIA', AVG: 'MÉDIA', MIN: 'MÍNIMO', MAX: 'MÁXIMO', MEDIAN: 'MEDIANA', MED: 'MEDIANA', COUNT: 'CONT.NÚM', COUNTA: 'CONT.VALORES', COUNTBLANK: 'CONTAR.VAZIO',
  COUNTUNIQUE: 'CONT.ÚNICOS', COUNTIF: 'CONT.SE', COUNTIFS: 'CONT.SES', SUMIF: 'SOMASE', SUMIFS: 'SOMASES', AVERAGEIF: 'MÉDIASE', AVERAGEIFS: 'MÉDIASES', MAXIFS: 'MÁXIMOSES', MINIFS: 'MÍNIMOSES',
  SUMPRODUCT: 'SOMARPRODUTO', IF: 'SE', IFS: 'SES', IFERROR: 'SEERRO', IFNA: 'SEERRO', AND: 'E', OR: 'OU', NOT: 'NÃO', CHOOSE: 'ESCOLHER', XLOOKUP: 'PROCX', ROUND: 'ARRED',
  ROUNDUP: 'ARREDONDAR.PARA.CIMA', ROUNDDOWN: 'ARREDONDAR.PARA.BAIXO', TRUNC: 'ARREDONDAR.PARA.BAIXO', SQRT: 'RAIZ', POWER: 'POTÊNCIA', TODAY: 'HOJE', DATE: 'DATA', DAY: 'DIA', MONTH: 'MÊS',
  YEAR: 'ANO', WEEKDAY: 'DIA.DA.SEMANA', ISOWEEKNUM: 'NÚMSEMANA', WEEKNUM: 'NÚMSEMANA', DAYS: 'DIAS', EDATE: 'DATAM', EOMONTH: 'FIMMÊS', TEXT: 'TEXTO', CONCAT: 'CONCATENAR', CONCATENATE: 'CONCATENAR',
  TEXTJOIN: 'UNIRTEXTO', LEN: 'NÚM.CARACT', LEFT: 'ESQUERDA', RIGHT: 'DIREITA', MID: 'EXT.TEXTO', UPPER: 'MAIÚSCULA', LOWER: 'MINÚSCULA', TRIM: 'ARRUMAR', SUBSTITUTE: 'SUBSTITUIR', VALUE: 'VALOR',
  ISBLANK: 'ÉCÉL.VAZIA', ISNUMBER: 'ÉNÚM', TRUE: 'VERDADEIRO', FALSE: 'FALSO', SOMASSE: 'SOMASE', CONTAR: 'CONT.VALORES',
}
const chave = (s: string) => semAcento(s).toUpperCase()
const NOMES: Record<string, string> = Object.fromEntries([...Object.keys(FUNCOES).map(k => [chave(k), k]), ...Object.entries(INGLES)])
const nomeBonito = (s: string) => NOMES[chave(s)] ?? s
export const FUNCOES_NOMES = Object.keys(FUNCOES)
export const temFuncao = (s: string) => chave(s) in NOMES

/** TEXTO(valor; "dd/mm"), TEXTO(valor; "0,00") */
function formatar(v: Um, f: string): string {
  if (/[dmay]/i.test(f.replace(/"[^"]*"/g, '')) && !/^R\$/i.test(f)) {
    const n = numero(v)
    if (n instanceof Erro) return texto(v)
    const iso = new Data(n).iso
    const d = dataDe(iso)
    const nome = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', o).format(d).replace('.', '')
    return f.replace(/"([^"]*)"|d+|m+|[ay]+/gi, (m, t) => {
      if (t !== undefined) return t
      const k = m[0]!.toLowerCase()
      if (k === 'd') return m.length === 1 ? String(+iso.slice(8)) : m.length === 2 ? iso.slice(8) : nome({ weekday: m.length === 3 ? 'short' : 'long' })
      if (k === 'm') return m.length === 1 ? String(+iso.slice(5, 7)) : m.length === 2 ? iso.slice(5, 7) : nome({ month: m.length === 3 ? 'short' : 'long' })
      return m.length > 2 ? iso.slice(0, 4) : iso.slice(2, 4)
    })
  }
  const n = numero(v)
  if (n instanceof Erro) return texto(v)
  const pct = f.includes('%')
  const miolo = f.replace(/[^#0.,]/g, '')
  const casas = /[.,](0+)$/.exec(miolo.replace(/[.,](?=#?#?0?00?0?[.,])/g, ''))
  const milhar = /#[.,]##0/.test(miolo)
  const c = casas && !(milhar && /^#[.,]##0$/.test(miolo)) ? casas[1]!.length : 0
  const s = (pct ? n * 100 : n).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c, useGrouping: milhar })
  return (/R\$/.test(f) ? 'R$ ' : '') + s + (pct ? '%' : '')
}

import { cifrada } from '../../dados/cofre'
import { montaDia } from '../../dados/datas'
import { reais } from '../../dados/dinheiro'
import type { Base, Coluna, Linha, Opcao, Valor } from '../../dados/esquema'
import { novoId } from '../../dados/relogio'
import { plano } from '../../motor/texto'

/* Um gasto ou um recebimento pode entrar em qualquer planilha da pessoa. Aqui se decide em quais colunas
   e em que altura dela. Só regras, sem tela e sem banco. O que sai é negativo; o que entra, positivo. */
export const LANCAMENTOS = 'm-dinheiro'
export const PAPEIS = ['descricao', 'valor', 'entrou', 'data', 'categoria', 'forma'] as const
export type Papel = (typeof PAPEIS)[number]
/** Coluna de cada papel. '' não guarda; '+' cria a coluna quando a linha entrar */
export type Colunas = Record<Papel, string>
/** O que a pessoa mudou em uma planilha. O que falta é palpite */
export interface DaPlanilha {
  c?: Partial<Colunas>
  /** Gasto sem o sinal de menos */
  mais?: boolean
  /** Entra também em Lançamentos, para contar no mês */
  junto?: boolean
}
/** Guardado em ajustes.lancar */
export interface AjusteLancar {
  /** A planilha em que se começa; sem ela, Lançamentos */
  padrao?: string
  P?: Record<string, DaPlanilha>
}
export interface Lanc {
  dia: string
  descricao: string
  centavos: number
  entra: boolean
  /** Opção da coluna, pelo id ou pelo nome */
  categoria?: string
  forma?: string
}

const TIPOS: Record<Papel, Coluna['tipo'][]> = { descricao: ['texto', 'escolha'], valor: ['moeda', 'numero', 'texto'], entrou: ['moeda', 'numero', 'texto'], data: ['data', 'texto'], categoria: ['escolha', 'texto'], forma: ['escolha', 'texto'] }
/** As colunas que podem receber cada coisa */
export const servem = (b: Base, p: Papel) => b.colunas.filter(c => TIPOS[p].includes(c.tipo) && c.fmt !== 'porcento')
const nomeCol = (c: Coluna) => plano(c.nome).replace(/\s+/g, ' ').trim()
const CONTA = /\b(saldo|total|acumulad[oa]|limite|meta|parcelas?|qtde?|quantidade|numero|ordem)\b/
const DIA = /^(data|dia|quando)\b/
const CATEGORIA = /\b(categoria|classe|classificacao|tipo)\b/
const FORMA = /\b(forma|pagamento|pagto|metodo|meio|cartao|banco)\b/
const ENTRA = /^(entrad|entrou|receb|receit|credit|ganh|deposit)/
const SAI = /^(said|saiu|gast|despes|debit|pag)/

/** Palpite de quais colunas são o quê, pelo nome e pelo tipo. `por`: a coluna que só guarda o título dos grupos */
export function palpite(b: Base, por?: string): Colunas {
  const usadas = new Set([por])
  const acha = (T: Coluna['tipo'][], ...R: (RegExp | null)[]) => {
    for (const re of R) for (const t of T) {
      const c = b.colunas.find(c => c.tipo === t && c.fmt !== 'porcento' && !usadas.has(c.id) && (!re || re.test(nomeCol(c))))
      if (c) return usadas.add(c.id), c.id
    }
    return ''
  }
  const dinheiro = b.colunas.filter(c => (c.tipo === 'moeda' || c.tipo === 'numero') && c.fmt !== 'porcento' && !CONTA.test(nomeCol(c)))
  const e = dinheiro.find(c => ENTRA.test(nomeCol(c)))
  const s = dinheiro.find(c => SAI.test(nomeCol(c)))
  const VALOR = /^(valor|preco|quantia|montante|custo|gastos?|despesas?|r\$)/
  const v = e && s ? s : (dinheiro.find(c => VALOR.test(nomeCol(c)) && c.tipo === 'moeda') ?? dinheiro.find(c => VALOR.test(nomeCol(c))) ?? dinheiro.find(c => c.tipo === 'moeda') ?? b.colunas.find(c => c.tipo === 'texto' && /^(valor|preco|quantia|r\$)/.test(nomeCol(c))))
  const entrou = e && s ? e.id : ''
  usadas.add(v?.id).add(entrou)
  const data = acha(['data'], DIA, null) || acha(['texto'], DIA)
  const tipo = colunaEntraSai(b)?.c.id
  usadas.add(tipo)
  // "Tipo de gasto" sozinha é a descrição; ao lado de uma "Descrição", é a categoria
  const descricao = acha(['texto', 'escolha'], /\b(descricao|historico|o que)\b/, /^(item|produto|nome|titulo|lugar|local|onde|motivo|compra|conta|gastos?|despesas?|lancamento)\b/) || acha(['texto'], /gasto|despesa/) || acha(['texto', 'escolha'], /gasto|despesa/)
  const solta = descricao || b.colunas.find(c => c.tipo === 'texto' && !usadas.has(c.id) && !CATEGORIA.test(nomeCol(c)) && !FORMA.test(nomeCol(c)))?.id || acha(['texto'], null) || '+'
  usadas.add(solta)
  return { descricao: solta, valor: v?.id ?? '+', entrou, data, categoria: acha(['escolha', 'texto'], CATEGORIA), forma: acha(['escolha', 'texto'], FORMA) }
}
const NOVAS: Partial<Record<Papel, [string, Coluna['tipo']]>> = { descricao: ['Descrição', 'texto'], valor: ['Valor', 'moeda'] }
/** O palpite com o que a pessoa escolheu por cima. Coluna apagada volta a ser palpite */
export function colunasDe(b: Base, d?: DaPlanilha, por?: string): Colunas {
  const p = palpite(b, por)
  for (const k of PAPEIS) {
    const x = d?.c?.[k]
    if (x === undefined) continue
    // Pediu para criar a coluna: depois da primeira vez ela já existe
    if (x === '+') p[k] = NOVAS[k] ? (servem(b, k).find(c => nomeCol(c).replace(/ \d+$/, '') === plano(NOVAS[k]![0]))?.id ?? '+') : p[k]
    else if (x === '' ? !NOVAS[k] : servem(b, k).some(c => c.id === x)) p[k] = x
  }
  return p
}
/** Coluna de escolha que diz se é entrada ou saída: é preenchida sozinha */
function colunaEntraSai(b: Base): { c: Coluna; entra: Opcao; sai: Opcao } | undefined {
  for (const c of b.colunas) {
    if (c.tipo !== 'escolha') continue
    const entra = c.opcoes?.find(o => ENTRA.test(plano(o.nome).trim()))
    const sai = c.opcoes?.find(o => SAI.test(plano(o.nome).trim()))
    if (entra && sai) return { c, entra, sai }
  }
}
/** O gasto leva sinal de menos? Não, quando entrada e saída têm colunas separadas ou quando a própria planilha já guarda as saídas sem sinal */
export function comSinal(b: Base, m: Colunas, d: DaPlanilha | undefined, L: Linha[]): boolean {
  if (m.entrou) return false
  if (d?.mais !== undefined) return !d.mais
  const t = colunaEntraSai(b)
  if (!t) return true
  const S = L.filter(l => l.v[t.c.id] === t.sai.id).map(l => l.v[m.valor]).filter(v => typeof v === 'number')
  return !S.length || S.filter(v => v < 0).length * 2 >= S.length
}

/** A opção de uma coluna pelo id ou pelo nome; em coluna de texto, o próprio texto */
export const opcaoDe = (c: Coluna, x?: string): string | undefined => {
  if (!x) return undefined
  if (c.tipo !== 'escolha') return x
  return (c.opcoes?.find(o => o.id === x) ?? c.opcoes?.find(o => plano(o.nome).trim() === plano(x).trim()))?.id
}
export const nomeOpcao = (c: Coluna | undefined, x?: string) => (x && c?.tipo === 'escolha' ? c.opcoes?.find(o => o.id === x)?.nome : x)

/** As células da linha nova, na ordem das colunas. `colunas` só vem quando a planilha ganha uma coluna ou uma opção */
export function celulasPara(b: Base, m: Colunas, x: Lanc, sinal: boolean): { v: Record<string, Valor>; colunas?: Coluna[] } {
  let C = b.colunas
  const v: Record<string, Valor> = {}
  const col = (p: Papel): Coluna | undefined => {
    if (m[p] !== '+') return C.find(c => c.id === m[p])
    const [nome, tipo] = NOVAS[p]!
    let n = nome
    for (let i = 2; C.some(c => plano(c.nome).trim() === plano(n)); i++) n = `${nome} ${i}`
    const c: Coluna = { id: novoId(), nome: n, tipo }
    C = [...C, c]
    return c
  }
  const poe = (c: Coluna | undefined, y: Valor | undefined) => void (c && y !== undefined && y !== '' && (v[c.id] = y))

  const d = col('descricao')
  const texto = x.descricao.trim().slice(0, 300)
  if (d?.tipo === 'escolha' && texto && !opcaoDe(d, texto) && (d.opcoes?.length ?? 0) < 500) {
    const o = { id: novoId(), nome: texto.slice(0, 200), cor: (d.opcoes?.length ?? 0) % 8 }
    C = C.map(c => (c.id === d.id ? { ...c, opcoes: [...(c.opcoes ?? []), o] } : c))
    poe(d, o.id)
  } else if (d) poe(d, d.tipo === 'escolha' ? opcaoDe(d, texto) : texto)

  const cv = x.entra && m.entrou ? col('entrou') : col('valor')
  const c = x.entra || !sinal ? x.centavos : -x.centavos
  poe(cv, cv?.tipo === 'texto' ? reais(c) : cv?.tipo === 'numero' ? c / 100 : c)
  const cd = col('data')
  poe(cd, cd?.tipo === 'texto' ? x.dia.split('-').reverse().join('/') : x.dia)
  for (const p of ['categoria', 'forma'] as const) {
    const k = col(p)
    if (k) poe(k, opcaoDe(k, x[p]))
  }
  const t = colunaEntraSai(b)
  if (t && v[t.c.id] === undefined) v[t.c.id] = x.entra ? t.entra.id : t.sai.id
  return C === b.colunas ? { v } : { v, colunas: C }
}

const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const FALA_DE_DIA = new RegExp(`\\b(${MESES.join('|')}|\\d{1,2}/\\d{1,4}|20\\d\\d)\\b`)
/** Depois da última linha preenchida, mesmo que a planilha tenha linhas vazias no fim. Quando as mais novas ficam em cima, antes da primeira.
    Em planilha separada por títulos, junto das linhas do mesmo dia ou do mesmo mês. `L` vem na ordem da planilha, também com o PIN fechado */
export function ondeEntra(L: Linha[], b: Base, m: Colunas, dia: string, por?: string): { ordem: number; grupo?: string } {
  const C = new Map(b.colunas.map(c => [c.id, c]))
  const cheia = (l: Linha) => Object.entries(l.v).some(([k, x]) => k !== por && C.has(k) && x !== false && x !== '' && !(typeof x === 'string' && x.startsWith('=')) && !(Array.isArray(x) && !x.length))
  const E = L.filter(cheia)
  const texto = (l: Linha, c: string) => (typeof l.v[c] === 'string' && !cifrada(l.v[c]) ? (l.v[c] as string) : '')
  let alvo = E
  let grupo: string | undefined
  const g = por && !Object.values(m).includes(por) ? C.get(por) : undefined
  if (g && (g.tipo === 'texto' || g.tipo === 'escolha')) {
    const ultimo = (f: (l: Linha) => boolean) => texto(E.filter(l => texto(l, g.id) && f(l)).at(-1) ?? ({ v: {} } as Linha), g.id) || undefined
    const nome = (l: Linha) => plano(nomeOpcao(g, texto(l, g.id)) ?? '')
    const mes = MESES[+dia.slice(5, 7) - 1]!
    grupo =
      (m.data && (ultimo(l => texto(l, m.data) === dia) ?? ultimo(l => texto(l, m.data).startsWith(dia.slice(0, 7))))) ||
      ultimo(l => nome(l).includes(mes) && (!/\b20\d\d\b/.test(nome(l)) || nome(l).includes(dia.slice(0, 4)))) ||
      // Título que fala de outro mês não serve; "Casa" ou "Carro" serve
      ultimo(l => l === E.at(-1) && !FALA_DE_DIA.test(nome(l)))
    if (grupo) alvo = E.filter(l => texto(l, g.id) === grupo)
  }
  const fim = (ordem: number) => ({ ordem, grupo })
  if (!alvo.length) alvo = E
  if (!alvo.length) return fim(L.length ? L[0]!.ordem - 1 : 0)
  const D = m.data ? alvo.map(l => texto(l, m.data)).filter(d => /^\d{4}-\d\d-\d\d$/.test(d) && montaDia(+d.slice(0, 4), +d.slice(5, 7), +d.slice(8))) : []
  const desce = D.filter((d, i) => i && d < D[i - 1]!).length
  const sobe = D.filter((d, i) => i && d > D[i - 1]!).length
  const emCima = D.length > 2 && desce > 1 && desce >= 4 * sobe
  const i = L.indexOf(emCima ? alvo[0]! : alvo.at(-1)!)
  const a = L[emCima ? i - 1 : i]?.ordem
  const z = L[emCima ? i : i + 1]?.ordem
  if (a === undefined) return fim(z! - 1)
  if (z === undefined) return fim(a + 1)
  // Um passo pequeno a partir da vizinha: cabem milhares de linhas no mesmo vão
  const vao = Math.min(1e-4, (z - a) / 2)
  return fim(emCima ? z - vao : a + vao)
}

/** Categorias ou formas que dá para escolher nesta coluna. Em coluna de texto, as que já foram usadas */
export function opcoesDaColuna(c: Coluna | undefined, L: Linha[]): { id: string; nome: string; cor?: number }[] {
  if (!c) return []
  if (c.tipo === 'escolha') return c.opcoes ?? []
  const n = new Map<string, number>()
  for (const l of L) {
    const s = typeof l.v[c.id] === 'string' ? (l.v[c.id] as string).trim() : ''
    if (s && s.length <= 40 && !s.startsWith('=')) n.set(s, (n.get(s) ?? 0) + 1)
  }
  return [...n].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([s]) => ({ id: s, nome: s }))
}

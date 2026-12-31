import { bd } from '../../dados/banco'
import type { Base, Coluna, Grupo, Linha, Tipo, Valor, Visao } from '../../dados/esquema'
import { gravar, mudar, type Desfazer, type Mudanca } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { folha, lojaBases, lojaPaginas } from '../../dados/vivo'
import type { Motor } from '../../motor/base'
import { ErroEscrita, guardarFormula, mostrarFormula, refsDe } from '../../motor/formula'
import { ehGrupo } from '../../motor/filtro'
import { nomeLimpo } from '../../planilha/importa'
import { moduloDe } from '../paginas/arvore'

export const NOMES_TIPO: Record<Tipo, string> = {
  texto: 'Texto',
  numero: 'Número',
  moeda: 'Dinheiro (R$)',
  data: 'Data',
  caixa: 'Caixa de marcar',
  escolha: 'Escolha',
  varias: 'Várias escolhas',
  link: 'Link',
  relacao: 'Ligação com outra planilha',
  formula: 'Fórmula',
  resumo: 'Resumo da ligação',
}
export const CORES_NOME = ['Azul', 'Verde', 'Laranja', 'Rosa', 'Ciano', 'Amarelo', 'Roxo', 'Vermelho']

// ---- desfazer com Ctrl+Z dentro da planilha ----
const pilha: Desfazer[] = []
export async function anotar(p: Promise<Desfazer>): Promise<Desfazer> {
  const d = await p
  pilha.push(d)
  if (pilha.length > 60) pilha.shift()
  return d
}
export const desfazerUltimo = async () => {
  const d = pilha.pop()
  if (d) await d()
  return !!d
}

export async function novaPlanilha(nome: string, pai: string | undefined, ordem: number): Promise<string> {
  const id = novoId()
  await gravar([
    { tabela: 'paginas', id, campos: { nome, tipo: 'planilha', pai, modulo: moduloDe(pai), ordem } },
    { tabela: 'bases', id, campos: { colunas: [{ id: novoId(), nome: 'Nome', tipo: 'texto' }, { id: novoId(), nome: 'Situação', tipo: 'escolha', opcoes: ['A fazer', 'Fazendo', 'Feito'].map((n, i) => ({ id: novoId(), nome: n, cor: [0, 2, 1][i]! })) }, { id: novoId(), nome: 'Data', tipo: 'data' }] } },
    { tabela: 'visoes', id: novoId(), campos: { base: id, nome: 'Tabela', jeito: 'tabela', ordem: 0 } },
    ...[0, 1, 2].map(i => ({ tabela: 'linhas', id: novoId(), campos: { base: id, ordem: i, v: {} } }) as Mudanca),
  ])
  return id
}

/** Valores que a linha nova precisa ter para aparecer com o filtro ligado */
function doFiltro(b: Base, g?: Grupo): Linha['v'] {
  const v: Linha['v'] = {}
  if (g?.e !== 'e') return v
  for (const r of g.L) {
    if (ehGrupo(r)) continue
    const c = b.colunas.find(c => c.id === r.col)
    if (!c) continue
    if (r.op === 'um_de' && Array.isArray(r.v) && r.v[0]) v[c.id] = c.tipo === 'varias' ? [r.v[0]] : r.v[0]
    else if (r.op === 'igual' && r.v !== undefined && !['formula', 'resumo'].includes(c.tipo)) v[c.id] = r.v
    else if (r.op === 'sim') v[c.id] = true
  }
  return v
}
export async function novaLinha(b: Base, v: Linha['v'] = {}, visao?: Pick<Visao, 'filtro'>): Promise<string> {
  const id = novoId()
  const L = folha(b.id)?.linhas
  const ultima = (folha(b.id)?.tudo ? L?.at(-1) : undefined) ?? (await bd.linhas.where('[base+ordem]').between([b.id, -Infinity], [b.id, Infinity]).last())
  await anotar(gravar([{ tabela: 'linhas', id, campos: { base: b.id, ordem: (ultima?.ordem ?? -1) + 1, v: { ...doFiltro(b, visao?.filtro), ...v } } }]))
  return id
}
export const mudarCelula = (id: string, col: string, x: Valor | undefined) => anotar(mudar('linhas', id, { v: { [col]: x } }))
export const duplicarLinha = (l: Linha) => anotar(gravar([{ tabela: 'linhas', id: novoId(), campos: { base: l.base, ordem: l.ordem + 0.0001, v: l.v } }]))

export const mudarColunas = (b: Base, colunas: Coluna[]) => anotar(mudar('bases', b.id, { colunas }))
/** Cria a opção e já devolve o id, para usar na célula na mesma hora */
export function comOpcao(c: Coluna, nome: string): { c: Coluna; id: string } {
  const id = novoId()
  return { c: { ...c, opcoes: [...(c.opcoes ?? []), { id, nome: nome.trim().slice(0, 200), cor: (c.opcoes?.length ?? 0) % 8 }] }, id }
}

/** Onde esta coluna é usada em contas: apagar ela quebraria essas colunas */
export function quemUsa(base: string, col: string): string[] {
  const R: string[] = []
  for (const b of lojaBases.dados?.values() ?? []) {
    const p = lojaPaginas.dados?.get(b.id)
    if (!p || p.lixo) continue
    const usa = (f?: string) => !!f && refsDe(f).some(r => r.c === col && (r.b ?? b.id) === base)
    for (const c of b.colunas) if (c.id !== col && (usa(c.f) || (c.junta && (c.junta.por === col || c.junta.col === col)))) R.push(b.id === base ? c.nome : `${c.nome} (${p.nome})`)
  }
  return R
}

// ---- fórmulas com nomes ----
const igual = (a: string, b: string) => a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR')
export function acharColuna(b: Base, colunas = b.colunas) {
  return (base: string | undefined, col: string): string => {
    const nesta = (C: Coluna[], onde: string) => {
      const c = C.find(c => igual(c.nome, col))
      if (!c) throw new ErroEscrita(`Não achei a coluna "${col}"${onde}.`)
      return c.id
    }
    if (base === undefined) return nesta(colunas, '')
    const eu = lojaPaginas.dados?.get(b.id)
    const [pasta, nome] = base.includes('/') ? [base.slice(0, base.lastIndexOf('/')), base.slice(base.lastIndexOf('/') + 1)] : [null, base]
    const todas = [...(lojaPaginas.dados?.values() ?? [])].filter(p => p.tipo === 'planilha' && !p.lixo && igual(p.nome, nome) && (pasta === null || igual(lojaPaginas.dados?.get(p.pai ?? '')?.nome ?? '', pasta)))
    const alvo = todas.find(p => p.id === b.id) ?? (todas.length > 1 ? todas.find(p => p.pai === eu?.pai) : todas[0])
    if (!alvo) throw new ErroEscrita(todas.length ? `Há mais de uma planilha chamada "${nome}". Escreva a pasta antes: [Pasta/${nome}].` : `Não achei a planilha "${nome}".`)
    return `${alvo.id}.${nesta(alvo.id === b.id ? colunas : (lojaBases.dados?.get(alvo.id)?.colunas ?? []), ` em ${alvo.nome}`)}`
  }
}
export const lerFormula = (b: Base, s: string, colunas?: Coluna[]) => guardarFormula(s, acharColuna(b, colunas))
export function verFormula(b: Base, f: string): string {
  const eu = lojaPaginas.dados?.get(b.id)
  return mostrarFormula(f, (o, c) => {
    const base = o ? lojaBases.dados?.get(o) : b
    const nome = base?.colunas.find(k => k.id === c)?.nome ?? 'coluna apagada'
    if (!o) return `[${nome}]`
    const p = lojaPaginas.dados?.get(o)
    const xara = [...(lojaPaginas.dados?.values() ?? [])].some(q => q.id !== o && !q.lixo && q.tipo === 'planilha' && igual(q.nome, p?.nome ?? ''))
    const pasta = xara && p?.pai !== eu?.pai ? lojaPaginas.dados?.get(p?.pai ?? '')?.nome : undefined
    return `[${pasta ? pasta + '/' : ''}${p?.nome ?? 'planilha apagada'}].[${nome}]`
  })
}
export const nomeNovo = (b: Base, base: string) => {
  let n = nomeLimpo(base) || 'Coluna'
  for (let i = 2; b.colunas.some(c => igual(c.nome, n)); i++) n = `${nomeLimpo(base) || 'Coluna'} ${i}`
  return n
}
export const mesmoNome = igual

/** Passa os valores de uma coluna para outro tipo. O que não servir fica de fora, e a contagem volta para avisar */
export function converter(m: Motor, b: string, de: Coluna, para: Coluna, ler: (s: string, c: Coluna, nova?: (n: string) => string | null) => Valor | undefined | null, mostra: (i: number) => string): { M: Mudanca[]; para: Coluna; perdidos: number } {
  const p = m.P.get(b)!
  let c = para
  let perdidos = 0
  const M: Mudanca[] = []
  p.linhas.forEach((l, i) => {
    const s = mostra(i)
    const antes = l.v[de.id]
    let x: Valor | undefined | null = undefined
    if (['formula', 'resumo', 'relacao'].includes(para.tipo)) x = undefined
    else if (s)
      x = ler(s, c, nome => {
        if ((c.opcoes?.length ?? 0) >= 500) return null
        const o = comOpcao(c, nome)
        c = o.c
        return o.id
      })
    if (x === null) perdidos++
    if ((x ?? undefined) !== antes) M.push({ tabela: 'linhas', id: l.id, campos: { v: { [de.id]: x ?? undefined } } })
  })
  return { M, para: c, perdidos }
}

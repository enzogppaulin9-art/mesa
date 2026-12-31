import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { bd } from '../src/dados/banco'
import type { Linha } from '../src/dados/esquema'
import { gravar } from '../src/dados/gravar'
import { excluirPlanilhas } from '../src/dados/lixeira'
import { alturaDe, marcaDe, type NoAlto } from '../src/modulos/planilhas/useParada'
import { doTopico, entre, montar, mover, paraLevar, pedacos, porParagrafo, procurar, proxima, trecho, vazio } from '../src/modulos/psicologa/contas'

let o = 0
const l = (base: string, id: string, v: Linha['v'], ordem = ++o): Linha => ({ id, base, ordem, criado: o, mod: 1, v })
const T = [l('m-topicos', 'fam', { nome: 'Família', cor: 2 }), l('m-topicos', 'inf', { nome: 'Infância', cor: 11 })]
const R = [l('m-reflexoes', 'r1', { data: '2026-12-01', tipo: 'reflexao' }), l('m-reflexoes', 'r2', { data: '2026-12-20', nome: 'Natal', tipo: 'reflexao' }), l('m-reflexoes', 's1', { data: '2027-01-05', tipo: 'sessao', hora: '15:00' }), l('m-reflexoes', 's2', { data: '2027-01-12', tipo: 'sessao' })]
const B = [l('m-blocos', 'b2', { reflexao: ['r2'], texto: 'Segundo' }, 5), l('m-blocos', 'b1', { reflexao: ['r2'], texto: 'Primeiro, com a família', topico: ['fam'], levar: true }, 2), l('m-blocos', 'b3', { texto: 'A rua antiga', topico: ['inf', 'sumiu'], data: '2026-11-01', quando: 'aos 6' }, 9), l('m-blocos', 'b4', { texto: 'Solta', data: '2026-10-01', reflexao: ['apagada'] }, 10), l('m-blocos', 'b5', { texto: 'Já falei', falado: '2026-12-02', levar: true }, 11)]
const x = montar(T, R, B)

describe('Psicóloga: juntar o que foi escrito', () => {
  it('põe os blocos na ordem, dentro da reflexão, e as reflexões da mais nova para a mais velha', () => {
    expect(x.R.map(r => r.id)).toEqual(['s2', 's1', 'r2', 'r1'])
    expect(x.R[2]!.B.map(b => b.id)).toEqual(['b1', 'b2'])
    expect(x.T.map(t => t.cor)).toEqual([2, 3])
  })
  it('um tópico ou uma reflexão que sumiu não leva o texto junto', () => {
    expect(x.B.find(b => b.id === 'b3')!.topicos).toEqual(['inf'])
    expect(doTopico(x, null).map(b => b.id)).toEqual(['b4'])
    expect(doTopico(x, 'fam').map(b => b.id)).toEqual(['b1'])
  })
  it('sabe o que levar, o que já foi falado e qual é a próxima sessão', () => {
    expect(paraLevar(x).map(b => b.id)).toEqual(['b1'])
    expect(proxima(x, '2026-12-31')!.id).toBe('s1')
    expect(proxima(x, '2027-01-06')!.id).toBe('s2')
    expect(proxima(x, '2027-02-01')).toBeUndefined()
  })
  it('procura sem acento, em qualquer bloco e no nome do tópico', () => {
    expect(procurar(x, 'familia natal').r.map(r => r.id)).toEqual(['r2'])
    expect(procurar(x, 'INFANCIA').b.map(b => b.id)).toEqual(['b3'])
    expect(procurar(x, '  ')).toEqual({ r: [], b: [] })
  })
})
describe('Psicóloga: dividir e ordenar', () => {
  it('corta no cursor, sem perder letra nem deixar pedaço vazio', () => {
    expect(pedacos('Um dia. Outro dia.', 8)).toEqual(['Um dia.', 'Outro dia.'])
    expect(pedacos('Um dia. Outro dia.', 0)).toBeNull()
    expect(pedacos('Um dia.   ', 8)).toBeNull()
    expect(pedacos('a\n\nb\n\n\nc', null)).toEqual(['a', 'b', 'c'])
    expect(porParagrafo('uma linha\noutra linha')).toEqual(['uma linha', 'outra linha'])
  })
  it('acha lugar entre dois blocos', () => {
    expect(entre(1, 2, 3)).toEqual([1.25, 1.5, 1.75])
    expect(entre(4, undefined, 2)).toEqual([5, 6])
  })
  it('troca de lugar mesmo quando dois blocos vieram com o mesmo lugar', () => {
    const L = montar([], [R[0]!], [l('m-blocos', 'a', { reflexao: ['r1'], texto: 'a' }, 1), l('m-blocos', 'b', { reflexao: ['r1'], texto: 'b' }, 1), l('m-blocos', 'c', { reflexao: ['r1'], texto: 'c' }, 2)]).R[0]!.B
    const M = new Map(mover(L, 'c', -1).map(m => [m.id, (m.campos as { ordem: number }).ordem]))
    expect(L.map(b => ({ id: b.id, o: M.get(b.id) ?? b.ordem })).sort((p, q) => p.o - q.o).map(b => b.id)).toEqual(['a', 'c', 'b'])
    expect(mover(L, 'a', -1)).toEqual([])
  })
  it('bloco só com título pronto conta como vazio; com título próprio, não', () => {
    expect(vazio({ nome: 'O que senti', texto: ' ' })).toBe(true)
    expect(vazio({ nome: 'Sonho', texto: '' })).toBe(false)
    expect(trecho('Uma frase comprida demais para caber', 20)).toBe('Uma frase comprida…')
  })
})
describe('planilha reabre onde parou', () => {
  const L: NoAlto[] = Array.from({ length: 50 }, (_, i) => ({ i: 'l' + i }))
  it('guarda a linha do alto e volta para ela, mesmo com linhas novas antes', () => {
    const m = marcaDe(405, L, 40)
    expect(m).toMatchObject({ i: 'l10', n: 10, d: 5 })
    expect(alturaDe(m, L, 40)).toBe(405)
    expect(alturaDe(m, [{ i: 'nova1' }, { i: 'nova2' }, ...L], 40)).toBe(485)
  })
  it('sem a linha, vai para perto; no começo, fica no começo', () => {
    expect(alturaDe(marcaDe(405, L, 40), L.filter(x => !('i' in x && x.i === 'l10')), 40)).toBe(405)
    expect(alturaDe(marcaDe(1900, L, 40), L.slice(0, 5), 40)).toBe(180)
    expect(alturaDe(marcaDe(0, L, 40), [{ i: 'nova' }, ...L], 40)).toBe(0)
  })
})
describe('excluir planilhas', () => {
  beforeEach(async () => {
    for (const t of bd.tables) await t.clear()
  })
  const p = (id: string, nome: string, tipo: 'texto' | 'planilha', pai?: string, c = {}) => ({ tabela: 'paginas' as const, id, campos: { nome, tipo, pai, ordem: 1, ...c } })
  const vivas = async () => (await bd.paginas.toArray()).filter(x => !x.lixo).map(x => x.id).sort()
  it('a pasta vai junto com a última aba, e as notas de cada aba com ela', async () => {
    await gravar([p('g', 'Gastos', 'texto'), p('a', 'Contas', 'planilha', 'g'), p('an', 'Contas: notas', 'texto', 'g', { texto: 'nota da planilha' }), p('b', 'Dias', 'planilha', 'g')])
    const volta = await excluirPlanilhas(['a'])
    expect(await vivas()).toEqual(['b', 'g'])
    await volta()
    expect(await vivas()).toEqual(['a', 'an', 'b', 'g'])
    await excluirPlanilhas(['a', 'b'])
    expect(await vivas()).toEqual([])
  })
  it('não toca no que a pessoa escreveu ou pôs na mesma página', async () => {
    await gravar([p('g', 'Gastos', 'texto', undefined, { texto: 'Lembrar de pagar' }), p('a', 'Contas', 'planilha', 'g'), p('h', 'Outra', 'texto'), p('c', 'Dias', 'planilha', 'h'), p('d', 'Ideias', 'texto', 'h')])
    await excluirPlanilhas(['a', 'c'])
    expect(await vivas()).toEqual(['d', 'g', 'h'])
  })
})

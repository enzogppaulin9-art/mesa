import { describe, expect, it } from 'vitest'
import type { Base, Linha, Pagina, Tarefa } from '../src/dados/esquema'
import type { Resumo } from '../src/elo/caderno'
import { eventos, ladoALado, type Evento, type Fontes } from '../src/modulos/agenda/eventos'
import { deHoje, justa } from '../src/modulos/planilhas/largura'
import { abaInicial, grupos, medidas, repetidas } from '../src/modulos/painel/grupos'

const as = (d: number, h: number, m = 0) => +new Date(2026, 11, d, h, m)
const vazio: Fontes = { T: [], cad: null, marcados: [], treinos: [] }
const cad = (o: Partial<Resumo>) => ({ v: 1, mats: [{ id: 'f', nome: 'Fisiologia', cor: 1 }], datas: [], aulas: [], ...o }) as unknown as Resumo
const aula = (id: string, ini: number, fim: number, o = {}) => ({ id, titulo: id, k: 'aula', mat: 'f', ini, fim, dia: false, onde: '', ...o })
const tarefa = (id: string, o: Partial<Tarefa>) => ({ id, criado: 1, mod: 1, titulo: id, estado: 'aberta', ...o }) as Tarefa
const curto = (E: Evento[]) => E.map(e => [e.dia.slice(8), e.titulo, e.ini, e.fim])

describe('agenda', () => {
  it('parte em dois o que atravessa a meia-noite', () => {
    const f = { ...vazio, cad: cad({ aulas: [aula('Festa', as(30, 22), as(31, 2))] as never }) }
    expect(curto(eventos('2026-12-30', 2, f))).toEqual([['30', 'Festa', 1320, 1440], ['31', 'Festa', 0, 120]])
    expect(curto(eventos('2026-12-31', 1, f))).toEqual([['31', 'Festa', 0, 120]])
  })
  it('o que acaba à meia-noite em ponto não sobra para o outro dia', () => {
    expect(curto(eventos('2026-12-30', 2, { ...vazio, cad: cad({ aulas: [aula('Show', as(30, 21), as(31, 0))] as never }) }))).toEqual([['30', 'Show', 1260, 1440]])
  })
  it('dia inteiro repete em cada dia e para no último', () => {
    const f = { ...vazio, cad: cad({ aulas: [aula('Recesso', as(28, 0), as(31, 0), { dia: true })] as never }) }
    expect(curto(eventos('2026-12-29', 7, f)).map(e => e[0])).toEqual(['29', '30'])
  })
  it('a prova que já veio do Google Agenda não aparece duas vezes', () => {
    const f = { ...vazio, cad: cad({ aulas: [aula('Prova 1', as(30, 8), as(30, 10), { k: 'prova' })] as never, datas: [{ id: 'p', titulo: 'prova 1', tipo: 'prova', mat: 'f', data: '2026-12-30' }, { id: 'q', titulo: 'Prova 2', tipo: 'prova', mat: 'f', data: '2026-12-30' }] as never }) }
    expect(eventos('2026-12-30', 1, f).map(e => e.titulo)).toEqual(['Prova 2', 'Prova 1'])
  })
  it('junta tarefas, treinos e atendimentos, em ordem de dia e hora', () => {
    const E = eventos('2026-12-28', 7, {
      cad: null,
      T: [tarefa('Tarde', { vence: '2026-12-30', hora: '23:50' }), tarefa('Sem hora', { vence: '2026-12-30' }), tarefa('Sem dia', {}), tarefa('Fora', { vence: '2027-01-04' })],
      marcados: [{ id: 'm', nome: 'Consulta', data: '2026-12-29', hora: '14:00', min: 90, servicos: '' }] as never,
      treinos: [{ id: 't', base: 'm-treinos', ordem: 0, criado: 1, mod: 1, v: { data: '2026-12-30', tipo: 'b', estado: 'pulado' } }] as Linha[],
    })
    expect(curto(E)).toEqual([['29', 'Consulta', 840, 930], ['30', 'Sem hora', undefined, undefined], ['30', 'Tarde', 1430, 1440]])
  })
  it('põe lado a lado só os que batem no horário', () => {
    const e = (k: string, ini: number, fim: number) => ({ k, tipo: 'aula', titulo: k, dia: '2026-12-30', cor: '', ini, fim }) as Evento
    const L = Object.fromEntries(ladoALado([e('a', 480, 600), e('b', 540, 660), e('c', 600, 700), e('d', 720, 725), e('f', 740, 800), e('g', 900, 960)]).map(x => [x.e.k, [x.c, x.n]]))
    // c cabe na coluna que a deixou livre; d é curto, mas ocupa meia hora e bate com f
    expect(L).toEqual({ a: [0, 2], b: [1, 2], c: [0, 2], d: [0, 2], f: [1, 2], g: [0, 1] })
  })
})

describe('painel', () => {
  const pg = (id: string, o: Partial<Pagina> = {}) => ({ id, criado: 1, mod: 1, nome: id, ordem: 0, tipo: 'planilha', ...o }) as Pagina
  const P = new Map([pg('w', { tipo: 'texto' }), pg('x', { pai: 'w', ordem: 0 }), pg('y', { pai: 'w', ordem: 1 }), pg('solta', { ordem: 2 }), pg('sem-base', { ordem: 3 })].map(p => [p.id, p]))
  const B = new Map([['x', {}], ['y', { hoje: { data: 'd' } }], ['solta', {}]] as [string, Base][])
  it('junta as planilhas do mesmo arquivo em um quadro', () => {
    const G = grupos(P as never, B, {})
    expect(G.map(g => [g.nome, g.abas.map(p => p.id)])).toEqual([['w', ['x', 'y']], ['solta', ['solta']]])
    expect(abaInicial(G[0]!, B)).toBe('y')
    expect(grupos(P as never, B, { solta: { ordem: 0 }, w: { ordem: 1 } }).map(g => g.id)).toEqual(['solta', 'w'])
  })
  it('no celular tudo encolhe, e a escolha dele vale por cima', () => {
    const c = medidas(undefined, 'celular')
    const l = medidas(undefined, 'larga')
    expect(c.zoom).toBeLessThan(l.zoom)
    expect(medidas({ letra: 'maior', alt: 'alto' }, 'celular').zoom).toBeGreaterThan(c.zoom)
    expect(medidas({ alt: 'alto' }, 'celular').alt).toBeGreaterThan(c.alt)
  })
  it('abre em hoje, ou no próximo dia que tiver, contando os títulos dos grupos', () => {
    expect(deHoje(['', '2026-12-29', '', '2026-12-30', '2026-12-30'], '2026-12-30')).toBe(3)
    expect(deHoje(['2027-01-05', '2026-12-01', '2027-01-02'], '2026-12-30')).toBe(2)
    expect(deHoje(['', '2026-12-01', '', '2026-12-28', '2026-12-28'], '2026-12-30')).toBe(3)
    expect(deHoje(['2026-12-01', '2026-12-28', '2027-02-01'], '2026-12-30')).toBe(2)
    expect(deHoje(['', ''], '2026-12-30')).toBe(-1)
  })
  it('coluna curta fica estreita e coluna comprida não passa da largura normal', () => {
    const c = (o: object) => ({ id: 'c', nome: 'Min', tipo: 'numero', ...o }) as never
    expect(justa(c({}), ['45', '5'])).toBe(64)
    expect(justa(c({ nome: 'Atividade', tipo: 'texto' }), ['x'.repeat(200)])).toBe(220)
    expect(justa(c({ nome: 'Data', tipo: 'data' }), [])).toBe(116)
  })
  it('esconde a coluna que só repete o título do grupo, e nunca uma com casas vazias', () => {
    const linhas = [['seg', '01', 'x', 'feito'], ['seg', '01', 'y', 'feito'], ['ter', '02', 'x', ''], ['ter', '02', 'x', '']]
    const v = (i: number, c: string) => linhas[i]![+c]!
    expect([...repetidas([0, 1, 2, 3], '0', ['1', '2', '3'], v)]).toEqual(['1'])
    // Um grupo por linha: tudo seria "igual dentro do grupo"
    expect([...repetidas([0, 2], '0', ['1', '2'], v)]).toEqual([])
  })
})

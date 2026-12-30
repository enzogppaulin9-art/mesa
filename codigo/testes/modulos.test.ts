import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { bd } from '../src/dados/banco'
import type { Linha } from '../src/dados/esquema'
import { gravar } from '../src/dados/gravar'
import { bate, salvar, apagar, zap } from '../src/modulos/atendimentos/agenda'
import { categoriaDe, daEntrada, doMes } from '../src/modulos/dinheiro/contas'
import { chave, haQuanto, juntarLista, lerLista, sortear } from '../src/modulos/musicas/lista'
import { colunaFixa, SEMENTES } from '../src/modulos/nucleo/sementes'
import { garantir, linhasDe } from '../src/modulos/nucleo/modulo'
import * as T from '../src/modulos/treino/plano'
import { entende } from '../src/motor/entende'

const L = (id: string, v: Linha['v'], x: Partial<Linha> = {}): Linha => ({ id, base: 'x', ordem: 0, criado: 1, mod: 1, v, ...x })
const tr = (data: string, tipo: string, estado = 'planejado', id = `tr-${data}-${tipo}`) => L(id, { data, tipo, estado })
const agora = new Date(2026, 11, 30, 10)

beforeEach(async () => {
  await Promise.all(bd.tables.map(t => t.clear()))
})
const limpo = async (m: 'treino' | 'dinheiro' | 'atendimentos' | 'musicas') => {
  await garantir(m)
}

test('as planilhas dos módulos nascem uma vez só, com as opções e as linhas de partida', async () => {
  await limpo('treino')
  expect((await bd.paginas.toArray()).map(p => p.id).sort()).toEqual(['m-corridas', 'm-exercicios', 'm-series', 'm-treinos'])
  expect((await bd.paginas.toArray()).every(p => p.modulo === 'treino')).toBe(true)
  const n = await bd.linhas.count()
  expect(n).toBeGreaterThan(30)
  await garantir('treino')
  expect(await bd.linhas.count()).toBe(n)
  for (const s of SEMENTES) {
    const ids = s.colunas.map(c => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const l of s.linhas ?? []) for (const k of Object.keys(l)) expect(ids).toContain(k)
    for (const c of s.colunas) if (c.rel) expect(SEMENTES.some(x => x.id === c.rel)).toBe(true)
  }
  expect(colunaFixa('m-treinos', 'tipo')).toBe(true)
  expect(colunaFixa('m-treinos', 'minha')).toBe(false)
})

test('Dia B e corrida: acha o choque e o dia livre mais perto', () => {
  const S = [tr('2026-12-30', 'b'), tr('2026-12-30', 'corrida'), tr('2026-12-31', 'c'), tr('2027-01-02', 'corrida')]
  expect(T.choques(S, '2026-12-30')).toEqual(['2026-12-30'])
  expect(T.choques(S, '2026-12-30', ['2026-12-30'])).toEqual([])
  // 31 tem treino, 29 já passou: o primeiro livre é 1 de janeiro
  expect(T.diaLivre(S, '2026-12-30', 'b', '2026-12-30')).toBe('2027-01-01')
  expect(T.chocaria(S, '2027-01-02', 'b')).toBe(true)
  expect(T.chocaria(S, '2027-01-02', 'a')).toBe(false)
  // Corrida pulada não conta; corrida feita com Dia B por fazer conta
  expect(T.choca([tr('2026-12-30', 'b'), tr('2026-12-30', 'corrida', 'pulado')], '2026-12-30')).toBeNull()
  expect(T.choca([tr('2026-12-30', 'b'), tr('2026-12-30', 'corrida', 'feito')], '2026-12-30')).not.toBeNull()
  expect(T.choca([tr('2026-12-30', 'b', 'feito'), tr('2026-12-30', 'corrida', 'feito')], '2026-12-30')).toBeNull()
  // Sem dia vazio por perto, vai para um que não tenha corrida
  const cheio = Array.from({ length: 21 }, (_, i) => tr(`2027-01-${String(i + 1).padStart(2, '0')}`, i % 2 ? 'corrida' : 'a'))
  expect(T.diaLivre(cheio, '2027-01-10', 'b', '2027-01-01')).toBe('2027-01-11')
  expect(T.choqueNaSemana({ 1: ['a'], 2: ['b', 'corrida'], 3: ['c'] })).toEqual({ d: 2, para: 4 })
  expect(T.choqueNaSemana(T.SEMANA_PADRAO)).toBeNull()
})

test('a semana se repete, não duplica e respeita o que foi feito ou tirado', async () => {
  await limpo('treino')
  const S = async () => (await bd.linhas.where('id').startsWith('tr-').toArray()).filter(l => !l.lixo)
  await T.planejar(T.SEMANA_PADRAO, '2026-12-28')
  expect((await S()).length).toBe(10)
  await T.planejar(T.SEMANA_PADRAO, '2026-12-28')
  expect((await S()).length).toBe(10)
  // Um feito, um mudado de dia, um tirado
  await gravar([
    { tabela: 'linhas', id: 'tr-2026-12-28-a', campos: { v: { estado: 'feito' } } },
    { tabela: 'linhas', id: 'tr-2026-12-30-b', campos: { v: { data: '2026-12-31', veio: '2026-12-30' } } },
    { tabela: 'linhas', id: 'tr-2027-01-01-c', campos: { lixo: 5 } },
  ])
  await T.trocarSemana({ 1: ['a'], 4: ['b'] }, await S(), '2026-12-28', {})
  const F = (await S()).map(l => `${l.v.data} ${l.v.tipo} ${l.v.estado}`).sort()
  expect(F).toEqual(['2026-12-28 a feito', '2026-12-31 b planejado', '2026-12-31 b planejado', '2027-01-04 a planejado', '2027-01-07 b planejado'])
  expect((await bd.ajustes.get('treino'))?.v).toMatchObject({ semana: { 4: ['b'] } })
})

test('subida de nível: alvo batido em dois treinos seguidos', () => {
  const e = T.exercicio(L('e', { nome: 'Flexão', dia: 'a', bloco: 'tr', conta: 'reps', series: 3, alvo: 8, niveis: 'Inclinada; Normal; Arqueiro', nivel: 'Normal' }))
  const s = (treino: string, data: string, V: number[], nivel = 'Normal'): T.Serie[] => V.map((valor, i) => ({ id: treino + i, ex: 'e', n: i + 1, valor, nivel, treino, data }))
  const A = s('t1', '2026-12-01', [8, 8, 9])
  const B = s('t2', '2026-12-08', [8, 9, 8])
  expect(T.subida(e, A)).toBeNull()
  expect(T.subida(e, [...A, ...B])).toEqual({ nivel: 'Arqueiro' })
  expect(T.subida(e, [...A, ...s('t2', '2026-12-08', [8, 7, 8])])).toBeNull()
  expect(T.subida(e, [...A, ...s('t2', '2026-12-08', [8, 8])])).toBeNull()
  expect(T.subida(e, [...s('t1', '2026-12-01', [9, 9, 9], 'Inclinada'), ...B])).toBeNull()
  expect(T.subida({ ...e, nivel: 'Arqueiro' }, [...s('t1', '2026-12-01', [8, 8, 8], 'Arqueiro'), ...s('t2', '2026-12-08', [8, 8, 8], 'Arqueiro')])).toEqual({ alvo: 10 })
  expect(T.recorde(e, [...A, ...s('t2', '2026-12-08', [10, 8, 8])], 't2')).toBe(10)
  expect(T.recorde(e, [...A, ...B], 't2')).toBeNull()
  expect(T.recorde(e, A, 't1')).toBeNull()
})

test('tempo e ritmo da corrida', () => {
  expect(T.minutosDe('27:30')).toBe(27.5)
  expect(T.minutosDe('1:02:30')).toBe(62.5)
  expect(T.minutosDe('30')).toBe(30)
  expect(T.minutosDe('27,5')).toBe(27.5)
  expect(T.minutosDe('27:75')).toBeNull()
  expect(T.minutosDe('')).toBeNull()
  expect(T.tempo(27.5 / 5)).toBe('5:30')
  expect(T.tempo(62.5)).toBe('1:02:30')
  expect(T.tempo(59.999)).toBe('1:00:00')
})

test('captura entende uma corrida, sem confundir com tarefa ou gasto', () => {
  const c = (s: string) => entende(s, agora)
  expect(c('corri 5 km em 27:30')).toMatchObject({ tipo: 'corrida', km: 5, min: 27.5, dia: '2026-12-30' })
  expect(c('Corri 5,2km 30 min ontem')).toMatchObject({ tipo: 'corrida', km: 5.2, min: 30, dia: '2026-12-29' })
  expect(c('corrida 10k em 1h02')).toMatchObject({ tipo: 'corrida', km: 10, min: 62 })
  expect(c('corri 8 km')).toMatchObject({ tipo: 'corrida', km: 8, min: undefined })
  expect(c('corrida 5 km amanhã 6h').tipo).toBe('tarefa')
  expect(c('correr 5 km sexta').tipo).toBe('tarefa')
  expect(c('corrida de uber 32,50 pix').tipo).toBe('despesa')
})

test('dinheiro: contas do mês, categorias e o que veio da Entrada', async () => {
  const D = [L('1', { data: '2026-12-02', descricao: 'Mercado', valor: -5000, categoria: 'alimentacao' }), L('2', { data: '2026-12-30', descricao: 'Salário', valor: 100000 }), L('3', { data: '2026-12-10', descricao: 'Uber', valor: -1550 }), L('4', { data: '2026-11-10', descricao: 'Outro', valor: -999 })]
  const m = doMes(D, '2026-12')
  expect([m.entrou, m.saiu, m.L.map(l => l.id)]).toEqual([100000, 6550, ['2', '3', '1']])
  expect(m.categorias).toEqual([{ id: 'alimentacao', v: 5000 }, { id: '', v: 1550 }])
  expect(doMes(D, '2026-12', '').L.map(l => l.id)).toEqual(['3'])
  expect(categoriaDe('MERCADO', [L('1', { descricao: 'mercado', categoria: 'casa' })])).toBe('casa')
  expect(categoriaDe('Mercado do bairro', [L('1', { descricao: 'Mercado', categoria: 'casa' })])).toBe('casa')
  expect(categoriaDe('uber para casa', [])).toBe('transporte')
  expect(categoriaDe('xyz', [])).toBeUndefined()
  expect(categoriaDe('uber', [], () => false)).toBeUndefined()
  await limpo('dinheiro')
  await gravar([{ tabela: 'entrada', id: 'g1', campos: { tipo: 'despesa', texto: 'Almoço', centavos: 3250, forma: 'Pix', dia: '2026-12-29' } }])
  const desfaz = await gravar(daEntrada(await bd.entrada.toArray(), []))
  expect((await bd.linhas.get('de-g1'))?.v).toEqual({ data: '2026-12-29', descricao: 'Almoço', valor: -3250, categoria: 'alimentacao', forma: 'pix' })
  expect(await bd.entrada.count()).toBe(0)
  await desfaz()
  expect(await bd.entrada.count()).toBe(1)
  expect(await bd.linhas.get('de-g1')).toBeUndefined()
})

test('músicas: lista colada em vários formatos', () => {
  expect(lerLista('1. Wonderwall - Oasis - F#m - Ouro - BH2\n- Asa Branca – Luiz Gonzaga\n\nTempo Perdido')).toEqual([
    { titulo: 'Wonderwall', artista: 'Oasis', tom: 'F#m', nivel: 'ouro', bh: 'bh2' },
    { titulo: 'Asa Branca', artista: 'Luiz Gonzaga' },
    { titulo: 'Tempo Perdido' },
  ])
  expect(lerLista('Música\tArtista\tNível\tBH\tSolo\tÚltima prática\tCifra\nPais e Filhos\tLegião Urbana\tDiamante\t4\tsim\t05/12/2026\thttps://ex.com/a')).toEqual([
    { titulo: 'Pais e Filhos', artista: 'Legião Urbana', nivel: 'diamante', bh: 'bh4', solo: 'pronto', ultima: '2026-12-05', link: 'https://ex.com/a' },
  ])
  expect(lerLista('Música - Oasis')).toEqual([{ titulo: 'Música', artista: 'Oasis' }])
  expect(lerLista('Creep - Radiohead - I III IV IVm')).toMatchObject([{ titulo: 'Creep', artista: 'Radiohead', graus: 'I III IV IVm' }])
  const r = juntarLista(lerLista('Wonderwall - Oasis - Ouro\nwonderwall - oasis\nNova - Fulano'), [L('w', { titulo: 'Wonderwall', artista: 'OASIS', nivel: 'prata' }), L('z', { titulo: 'Outra' })])
  expect([r.novas, r.completadas]).toEqual([1, 0])
  expect(chave('Água de Beber!', 'Tom')).toBe('aguadebeber|tom')
})
test('músicas: o sorteio prefere as paradas e não repete', () => {
  const M = [L('hoje', { titulo: 'a', ultima: '2026-12-30' }), L('ontem', { titulo: 'b', ultima: '2026-12-29' }), L('velha', { titulo: 'c', ultima: '2026-06-01' }), L('nunca', { titulo: 'd' })]
  expect(new Set(sortear(M, 9, '2026-12-30').map(l => l.id)).size).toBe(4)
  let s = 1
  const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647
  const n: Record<string, number> = {}
  for (let i = 0; i < 2000; i++) for (const l of sortear(M, 1, '2026-12-30', sorte)) n[l.id] = (n[l.id] ?? 0) + 1
  expect(n.velha!).toBeGreaterThan(n.nunca!)
  expect(n.nunca!).toBeGreaterThan(n.ontem ?? 0)
  expect(n.hoje ?? 0).toBeLessThan(5)
  expect([haQuanto(null), haQuanto(0), haQuanto(1), haQuanto(12), haQuanto(90)]).toEqual(['Nunca praticada', 'Hoje', 'Ontem', 'Há 12 dias', 'Há 3 meses'])
})

test('atendimento recebido entra uma vez em Dinheiro, acompanha correções e sai se desmarcar', async () => {
  await limpo('atendimentos')
  const base = { data: '2026-12-30', hora: '14:00', cliente: ' Cliente Um ', servicos: ['m-servicos-1'], valor: 8000, estado: 'marcado' }
  const S = await linhasDe('m-servicos')
  await salvar(undefined, base, [], S)
  const a = (await bd.linhas.where('[base+ordem]').between(['m-atendimentos', 0], ['m-atendimentos', Infinity]).toArray())[0]!
  const C = await bd.linhas.where('[base+ordem]').between(['m-clientes', 0], ['m-clientes', Infinity]).toArray()
  expect(C.map(c => c.v.nome)).toEqual(['Cliente Um'])
  const d = () => bd.linhas.get('at-' + a.id)
  expect(await d()).toBeUndefined()
  await salvar(a, { ...base, estado: 'feito', forma: 'pix' }, C, S)
  expect((await d())?.v).toEqual({ data: '2026-12-30', descricao: 'Cliente Um, Design de sobrancelhas', valor: 8000, forma: 'pix', categoria: 'atendimentos' })
  await gravar([{ tabela: 'linhas', id: 'at-' + a.id, campos: { v: { categoria: 'trabalho' } } }])
  await salvar(a, { ...base, cliente: 'cliente um', valor: 9000, estado: 'feito', forma: 'dinheiro' }, C, S)
  expect((await d())?.v).toMatchObject({ valor: 9000, forma: 'dinheiro', categoria: 'trabalho' })
  expect(await bd.linhas.where('[base+ordem]').between(['m-clientes', 0], ['m-clientes', Infinity]).count()).toBe(1)
  await salvar(a, { ...base, estado: 'cancelado' }, C, S)
  expect((await d())?.lixo).toBeTruthy()
  await salvar(a, { ...base, estado: 'feito', forma: 'pix' }, C, S)
  expect((await d())?.lixo).toBeUndefined()
  const desfaz = await apagar((await bd.linhas.get(a.id))!)
  expect((await d())?.lixo).toBeTruthy()
  await desfaz()
  expect((await d())?.lixo).toBeUndefined()
})
test('horários que batem e telefone para o WhatsApp', () => {
  const A = [L('1', { data: '2026-12-30', hora: '14:00', min: 45, estado: 'marcado' }), L('2', { data: '2026-12-30', hora: '16:00', estado: 'cancelado' })]
  expect(bate(A, { data: '2026-12-30', hora: '14:30' })?.id).toBe('1')
  expect(bate(A, { data: '2026-12-30', hora: '14:45' })).toBeUndefined()
  expect(bate(A, { data: '2026-12-30', hora: '13:30', min: 30 })).toBeUndefined()
  expect(bate(A, { data: '2026-12-30', hora: '16:00' })).toBeUndefined()
  expect(bate(A, { data: '2026-12-30', hora: '14:00' }, '1')).toBeUndefined()
  expect([zap('(11) 91234-5678'), zap('+55 11 91234-5678'), zap('1234')]).toEqual(['5511912345678', '5511912345678', null])
})

import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { bd } from '../src/dados/banco'
import type { Base, Coluna, Linha } from '../src/dados/esquema'
import { gravar, type Mudanca } from '../src/dados/gravar'
import { celulasPara, colunasDe, comSinal, ondeEntra, palpite, type Lanc } from '../src/modulos/dinheiro/destino'
import { lancarEm } from '../src/modulos/dinheiro/lancarEm'
import { garantir } from '../src/modulos/nucleo/modulo'
import { entende } from '../src/motor/entende'

const C = (nome: string, tipo: Coluna['tipo'], x: Partial<Coluna> = {}): Coluna => ({ id: nome.toLowerCase().replace(/[^a-z]/g, '') || 'x', nome, tipo, ...x })
const ops = (...N: string[]) => ({ opcoes: N.map((nome, i) => ({ id: 'o' + i, nome, cor: 0 })) })
const B = (...colunas: Coluna[]): Base => ({ id: 'b', criado: 1, mod: 1, colunas })
const L = (ordem: number, v: Linha['v'] = {}): Linha => ({ id: 'l' + ordem, base: 'b', ordem, criado: 1, mod: 1, v })
const uber: Lanc = { dia: '2027-01-01', descricao: 'Uber', centavos: 3000, entra: false }
beforeEach(async () => {
  // As planilhas prontas ficam: o app só as monta uma vez
  await Promise.all([bd.linhas.clear(), bd.ajustes.clear(), bd.paginas.delete('casa'), bd.bases.delete('casa'), bd.visoes.delete('v')])
})

test('acha sozinho as colunas de uma lista de gastos', () => {
  const b = B(C('DATA', 'data'), C('TIPO DE GASTO', 'texto'), C('VALOR', 'moeda'), C('SALDO', 'formula', { f: 'ACUMULADO([[valor]])' }))
  const m = palpite(b)
  expect(m).toMatchObject({ data: 'data', descricao: 'tipodegasto', valor: 'valor', entrou: '', categoria: '' })
  expect(celulasPara(b, m, uber, comSinal(b, m, undefined, []))).toEqual({ v: { data: '2027-01-01', tipodegasto: 'Uber', valor: -3000 } })
  expect(celulasPara(b, m, { ...uber, entra: true }, true).v.valor).toBe(3000)
})
test('"tipo de gasto" ao lado de uma descrição é a categoria, e saldo nunca é o valor', () => {
  const m = palpite(B(C('Saldo', 'moeda'), C('Tipo de gasto', 'escolha', ops('Casa')), C('Descrição', 'texto'), C('Quanto', 'moeda'), C('Pagamento', 'texto')))
  expect(m).toMatchObject({ descricao: 'descrio', valor: 'quanto', categoria: 'tipodegasto', forma: 'pagamento', data: '' })
})
test('entrada e saída em colunas separadas recebem o valor sem sinal', () => {
  const b = B(C('Item', 'texto'), C('Entrada', 'moeda'), C('Saída', 'moeda'))
  const m = palpite(b)
  expect([m.valor, m.entrou]).toEqual(['sada', 'entrada'])
  expect(celulasPara(b, m, uber, comSinal(b, m, undefined, [])).v).toEqual({ item: 'Uber', sada: 3000 })
  expect(celulasPara(b, m, { ...uber, entra: true }, false).v).toEqual({ item: 'Uber', entrada: 3000 })
})
test('coluna de entrada ou saída é preenchida, e o sinal segue o que a planilha já faz', () => {
  const b = B(C('Nome', 'texto'), C('Valor', 'moeda'), C('Tipo', 'escolha', ops('Receita', 'Despesa')))
  const m = palpite(b)
  expect(m.categoria).toBe('')
  expect(comSinal(b, m, undefined, [])).toBe(true)
  const semSinal = [L(0, { tipo: 'o1', valor: 500 }), L(1, { tipo: 'o1', valor: 900 })]
  expect(comSinal(b, m, undefined, semSinal)).toBe(false)
  expect(comSinal(b, m, { mais: false }, semSinal)).toBe(true)
  expect(celulasPara(b, m, uber, false).v).toEqual({ nome: 'Uber', valor: 3000, tipo: 'o1' })
})
test('número comum, texto e data escrita também servem', () => {
  const b = B(C('Dia', 'texto'), C('O que', 'texto'), C('Preço', 'numero'))
  expect(celulasPara(b, palpite(b), uber, true).v).toEqual({ dia: '01/01/2027', oque: 'Uber', preo: -30 })
  const t = B(C('O que', 'texto'), C('Valor', 'texto'))
  expect(celulasPara(t, palpite(t), uber, true).v).toEqual({ oque: 'Uber', valor: '-R$ 30,00' })
})
test('planilha sem dinheiro ganha a coluna Valor uma vez só', () => {
  const b = B(C('Assunto', 'texto'), C('Questões', 'numero'), C('Feito', 'caixa'))
  const m = palpite(b)
  expect(m.valor).toBe('+')
  const r = celulasPara(b, m, uber, true)
  const nova = r.colunas!.at(-1)!
  expect([nova.nome, nova.tipo, r.v[nova.id]]).toEqual(['Valor', 'moeda', -3000])
  const depois = { ...b, colunas: r.colunas! }
  expect(palpite(depois).valor).toBe(nova.id)
  expect(colunasDe(depois, { c: { valor: '+' } }).valor).toBe(nova.id)
  // Quem prefere outra coluna manda
  expect(colunasDe(b, { c: { valor: 'questes' } }).valor).toBe('questes')
  expect(colunasDe(b, { c: { valor: 'apagada', data: '' } })).toMatchObject({ valor: '+', data: '' })
})
test('descrição em coluna de escolha usa a opção que existe ou cria', () => {
  const b = B(C('Gasto', 'escolha', ops('Uber', 'Mercado')), C('Valor', 'moeda'))
  expect(celulasPara(b, palpite(b), { ...uber, descricao: 'uber' }, true)).toEqual({ v: { gasto: 'o0', valor: -3000 } })
  const r = celulasPara(b, palpite(b), { ...uber, descricao: 'Padaria' }, true)
  expect(r.colunas![0]!.opcoes!.map(o => o.nome)).toEqual(['Uber', 'Mercado', 'Padaria'])
  expect(r.v.gasto).toBe(r.colunas![0]!.opcoes![2]!.id)
})
test('entra depois da última linha preenchida, antes das vazias, e cabe muita coisa no vão', () => {
  const b = B(C('Data', 'data'), C('Gasto', 'texto'), C('Valor', 'moeda'), C('Pago', 'caixa'))
  const m = palpite(b)
  let T = [L(0, { gasto: 'Luz', valor: -1 }), L(1, { gasto: 'Água', valor: -1 }), L(2), L(3, { pago: false })]
  for (let i = 0; i < 3000; i++) {
    const { ordem } = ondeEntra(T, b, m, uber.dia)
    const k = T.findIndex(l => l.ordem === 2)
    expect(ordem > T[k - 1]!.ordem && ordem < 2).toBe(true)
    T = [...T.slice(0, k), { ...L(ordem, { gasto: 'x' }), id: 'n' + i }, ...T.slice(k)]
  }
  expect(ondeEntra([], b, m, uber.dia).ordem).toBe(0)
  expect(ondeEntra([L(4), L(5)], b, m, uber.dia).ordem).toBeLessThan(4)
  expect(ondeEntra(T.slice(0, 2), b, m, uber.dia).ordem).toBe(2)
})
test('com as mais novas em cima, entra em cima', () => {
  const b = B(C('Data', 'data'), C('Gasto', 'texto'), C('Valor', 'moeda'))
  const T = ['2026-12-30', '2026-12-20', '2026-12-20', '2026-12-01'].map((data, i) => L(i, { data, gasto: 'x', valor: -1 }))
  expect(ondeEntra(T, b, palpite(b), uber.dia).ordem).toBe(-1)
  expect(ondeEntra([...T].reverse().map((l, i) => ({ ...l, ordem: i })), b, palpite(b), uber.dia).ordem).toBe(4)
})
test('separada por títulos, entra junto do mês ou do assunto certo', () => {
  const b = B(C('Grupo', 'texto'), C('Data', 'data'), C('Gasto', 'texto'), C('Valor', 'moeda'))
  const m = palpite(b, 'grupo')
  expect(m.descricao).toBe('gasto')
  const x = (i: number, grupo: string, data?: string) => L(i, { grupo, gasto: 'x', ...(data && { data }) })
  const T = [x(0, 'Dezembro', '2026-12-02'), x(1, 'Janeiro', '2027-01-01'), x(2, 'Fevereiro', '2027-02-01')]
  expect(ondeEntra(T, b, m, '2027-01-20', 'grupo')).toEqual({ ordem: 1.0001, grupo: 'Janeiro' })
  expect(ondeEntra([x(0, 'Dezembro'), x(1, 'Janeiro')], b, m, '2026-12-20', 'grupo').grupo).toBe('Dezembro')
  expect(ondeEntra([x(0, 'Dezembro')], b, m, '2027-01-20', 'grupo').grupo).toBeUndefined()
  expect(ondeEntra([x(0, 'Casa'), x(1, 'Carro')], b, m, '2027-01-20', 'grupo').grupo).toBe('Carro')
  // Com o PIN fechado, o título está cifrado: não pode ser copiado para outra linha
  expect(ondeEntra([x(0, '\u0001abcdef:zzz')], b, m, '2027-01-20', 'grupo')).toEqual({ ordem: 1, grupo: undefined })
})

const cria = (colunas: Coluna[], linhas: Linha['v'][] = []): Mudanca[] => [
  { tabela: 'paginas', id: 'casa', campos: { nome: 'Gastos da casa', tipo: 'planilha', modulo: 'dinheiro', ordem: 0 } },
  { tabela: 'bases', id: 'casa', campos: { colunas } },
  { tabela: 'visoes', id: 'v', campos: { base: 'casa', nome: 'Tabela', jeito: 'tabela', ordem: 0 } },
  ...linhas.map((v, i): Mudanca => ({ tabela: 'linhas', id: 'k' + i, campos: { base: 'casa', ordem: i, v } })),
]
const doida = [C('Data', 'data'), C('Gasto', 'texto'), C('Valor', 'moeda')]
const de = async (base: string) => (await bd.linhas.toArray()).filter(l => l.base === base && !l.lixo).sort((a, b) => a.ordem - b.ordem)

test('guarda só na planilha escolhida, e desfazer tira a linha', async () => {
  await garantir('dinheiro')
  await gravar(cria(doida, [{ gasto: 'Luz', valor: -100 }]))
  const r = await lancarEm(uber, 'casa')
  expect((await de('casa')).at(-1)!.v).toEqual({ data: '2027-01-01', gasto: 'Uber', valor: -3000 })
  expect(r.em).toMatchObject({ base: 'casa', nome: 'Gastos da casa' })
  expect(await de('m-dinheiro')).toHaveLength(0)
  await r.volta()
  expect(await de('casa')).toHaveLength(1)
})
test('a de sempre vale sem pedir; contar no mês guarda nos dois, e o desfazer tira dos dois', async () => {
  await garantir('dinheiro')
  await gravar([...cria(doida), { tabela: 'ajustes', id: 'lancar', campos: { v: { padrao: 'casa', P: { casa: { junto: true } } } } }])
  const r = await lancarEm(uber)
  expect(await de('casa')).toHaveLength(1)
  expect((await de('m-dinheiro'))[0]!.v).toEqual({ data: '2027-01-01', descricao: 'Uber', valor: -3000, categoria: 'transporte' })
  await r.volta()
  expect([(await de('casa')).length, (await de('m-dinheiro')).length]).toEqual([0, 0])
  // Pedir Lançamentos vence a de sempre
  await lancarEm({ ...uber, categoria: 'lazer', forma: 'Pix' }, 'm-dinheiro')
  expect((await de('m-dinheiro'))[0]!.v).toMatchObject({ categoria: 'lazer', forma: 'pix' })
  // A de sempre foi para a lixeira: volta a ser Lançamentos. Uma pedida que sumiu dá erro, em vez de ir para outro lugar
  await gravar([{ tabela: 'paginas', id: 'casa', campos: { lixo: 1 } }])
  expect((await lancarEm(uber)).em).toBeUndefined()
  await expect(lancarEm(uber, 'casa')).rejects.toThrow()
})
test('a frase diz do que foi o gasto, sem a palavra gasto', () => {
  const f = (s: string) => entende(s, new Date(2027, 0, 1, 12))
  expect(f('Gasto de 30 reais uber')).toMatchObject({ tipo: 'despesa', titulo: 'Uber', centavos: 3000 })
  expect(f('gasto 30 reais com uber').titulo).toBe('Uber')
  expect(f('recebimento de 100 reais freela')).toMatchObject({ titulo: 'Freela', recebido: true })
  expect(f('gasto 30').titulo).toBe('Gasto')
})

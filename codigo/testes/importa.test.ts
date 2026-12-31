import { deflateSync, strFromU8, strToU8, unzipSync } from 'fflate'
import { describe, expect, it, test } from 'vitest'
import type { Coluna, Linha } from '../src/dados/esquema'
import { lerCsv } from '../src/planilha/csv'
import { abaDeTabela, anexar, combinar, detectar, gravaveis, montar } from '../src/planilha/importa'
import { ehPlanilha, lerPlanilhaMandada } from '../src/dados/recado'
import { escreverXlsx, lerPartes, lerXlsx } from '../src/planilha/xlsx'

const ler = (t: string) => detectar([abaDeTabela('Teste', lerCsv(t))])
const CONTAS = 'Data;Tipo;Valor;Saldo;Pago\n01/12/2026;Mercado;-150,00;-150,00;sim\n03/12/2026;Salário;2.000,00;1.850,00;sim\n05/12/2026;Mercado;-900,00;950,00;não\n'

test('acha os tipos das colunas e o saldo digitado', () => {
  const t = ler(CONTAS + '08/12/2026;Mercado;-120,50;829,50;sim\n').tabelas[0]!
  expect(t.colunas.map(k => k.tipo)).toEqual(['data', 'escolha', 'moeda', 'formula', 'caixa'])
  expect(t.colunas[3]!.saldo?.fora).toEqual([])
})
test('um saldo errado no meio é apontado pela linha', () => {
  let s = 0
  const L = Array.from({ length: 12 }, (_, i) => `${i + 1},00;${(s += i + 1 + (i === 6 ? 40 : 0)).toFixed(2).replace('.', ',')}`)
  const k = ler('Valor;Saldo\n' + L.join('\n')).tabelas[0]!.colunas[1]!
  expect(k.saldo?.fora.map(f => [f.linha, f.tinha, f.daria])).toEqual([[7, 47, 7]])
})
test('código com zero na frente continua texto', () => {
  expect(ler('Código;Nome\n0012;a\n0450;b\n').tabelas[0]!.colunas[0]!.tipo).toBe('texto')
})
test('o que é gravado passa inteiro e aponta para a planilha certa', () => {
  const l = ler(CONTAS)
  const p = montar(l, '2026-12-30')
  expect(p.conferencia.diferentes).toEqual([])
  expect(p.conferencia.perdidos).toEqual([])
  const g = gravaveis(l, p, 'Contas', 0)
  expect(g.M.filter(m => m.tabela === 'linhas')).toHaveLength(3)
  expect(g.M.some(m => m.tabela === 'paginas' && m.id === g.abrir)).toBe(true)
  expect(g.M.some(m => m.tabela === 'visoes')).toBe(true)
})
test('trazer linhas para uma planilha pronta: casa as colunas, pula as iguais e cria a opção que falta', () => {
  const B: Coluna[] = [
    { id: 'd', nome: 'data', tipo: 'data' },
    { id: 't', nome: 'Tipo', tipo: 'escolha', opcoes: [{ id: 'm', nome: 'mercado', cor: 0 }] },
    { id: 'v', nome: 'Valor', tipo: 'moeda' },
  ]
  const l = ler(CONTAS + '05/12/2026;Mercado;-900,00;50,00;não\n')
  const t = l.tabelas[0]!
  const mapa = combinar(t, B)
  expect(Object.values(mapa).slice(0, 3)).toEqual(['d', 't', 'v'])
  for (const k of t.colunas.slice(3)) mapa[k.id] = ''
  const jaTem = [{ id: '1', base: 'b', ordem: 0, criado: 0, mod: 0, v: { d: '2026-12-05', t: 'm', v: -90000 } }] as Linha[]
  const r = anexar(l, t, B, mapa, jaTem, true)
  // Duas compras iguais no arquivo e uma na planilha: entra a que falta
  expect([r.linhas.length, r.iguais]).toEqual([3, 1])
  expect(r.colunas.find(c => c.id === 't')!.opcoes!.map(o => o.nome)).toEqual(['mercado', 'Salário'])
  expect(B[1]!.opcoes).toHaveLength(1)
})
test('título de dia em que a pessoa marcou o status continua título, e o que ela marcou vai junto', () => {
  const dia = (d: string, n: string, marca = '') => [d, n, '', '', marca]
  const L = [
    ['Data', 'Tipo', 'Min', 'Atividade', 'Status'],
    dia('08/12/2026', 'TERÇA · 08/12 · 90 min · semana 1'), ['08/12/2026', 'Leitura', '45', 'p. 1', 'Feito'], ['08/12/2026', 'Revisão', '5', 'p. 1', 'Feito'],
    dia('11/12/2026', 'SEXTA · 11/12 · 90 min · semana 1', 'Feito'), ['11/12/2026', 'Leitura', '45', 'p. 2', ''], ['11/12/2026', 'Revisão', '5', 'p. 2', ''],
    dia('12/12/2026', 'SÁBADO · 12/12 · 60 min · semana 1'), ['12/12/2026', 'Leitura', '45', 'p. 3', ''],
    // Texto comprido de outro feitio, com só três casas cheias, é linha de verdade
    ['13/12/2026', 'Simulado com questões das provas antigas', '', '', 'Feito'],
  ]
  const t = detectar([abaDeTabela('plano', L)]).tabelas[0]!
  expect(t.linhas).toHaveLength(6)
  expect([...new Set(t.grupos.values())]).toEqual(['TERÇA · 08/12 · 90 min · semana 1', 'SEXTA · 11/12 · 90 min · semana 1 · Feito', 'SÁBADO · 12/12 · 60 min · semana 1'])
})

describe('planilha que vem do Google Drive pelo Caderno', () => {
  const arquivo = escreverXlsx([{ nome: 'Contas', colunas: [{ nome: 'Conta' }, { nome: 'Valor' }], linhas: [[{ v: 'Luz' }, { v: 80.5, fmt: 'moeda' }], [{ v: 'Água' }, { v: 40, fmt: 'moeda' }]] }])
  const manda = (x: object) => 'XLS1.' + btoa(String.fromCharCode(...deflateSync(strToU8(JSON.stringify(x))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  it('as partes soltas dão a mesma planilha que o arquivo', () => {
    const Z = unzipSync(arquivo)
    const s = manda({ n: 'Contas', d: 'dinheiro', f: Object.fromEntries(Object.entries(Z).map(([k, b]) => [k, strFromU8(b)])) })
    expect(ehPlanilha(s) && ehPlanilha('https://exemplo.com/mesa/#/importar/' + s) && !ehPlanilha('MESA1.abc')).toBe(true)
    const x = lerPlanilhaMandada('https://exemplo.com/mesa/#/importar/' + s)
    expect([x.n, x.d]).toEqual(['Contas', 'dinheiro'])
    expect(lerPartes(k => x.f![k])).toEqual(lerXlsx(arquivo))
  })
  it('cortada no caminho ou de outro tipo, avisa', () => {
    const s = manda({ n: 'Contas', csv: 'a;b\n1;2' })
    expect(lerPlanilhaMandada(s).csv).toBe('a;b\n1;2')
    expect(() => lerPlanilhaMandada(s.slice(0, -12))).toThrow(/incompleta/)
    expect(() => lerPlanilhaMandada(manda({ n: 1 }))).toThrow(/Não reconheci/)
  })
})

import { describe, expect, it } from 'vitest'
import { entende } from '../src/motor/entende'

// Quarta-feira, 30/12/2026, 10h
const Q = new Date(2026, 11, 30, 10)
const e = (s: string, d = Q) => entende(s, d, [{ id: 'his', nome: 'Histologia' }, { id: 'bio', nome: 'Bioquímica' }])

describe('captura', () => {
  it.each([
    ['Almoço 32,50 pix', { tipo: 'despesa', titulo: 'Almoço', centavos: 3250, forma: 'Pix', dia: '2026-12-30' }],
    ['gastei 20 no mercado', { tipo: 'despesa', titulo: 'Mercado', centavos: 2000, dia: '2026-12-30' }],
    ['uber R$ 18 ontem', { tipo: 'despesa', titulo: 'Uber', centavos: 1800, dia: '2026-12-29' }],
    ['recebi 1.200 da bolsa', { tipo: 'despesa', titulo: 'Bolsa', centavos: 120000, recebido: true, dia: '2026-12-30' }],
    ['paguei 150 reais de luz no cartão de crédito', { tipo: 'despesa', titulo: 'Luz', centavos: 15000, forma: 'Cartão', dia: '2026-12-30' }],
    ['livro 89,90 em dinheiro 28/12', { tipo: 'despesa', titulo: 'Livro', centavos: 8990, forma: 'Dinheiro', dia: '2026-12-28' }],
    ['pagar boleto de 150 reais sexta', { tipo: 'tarefa', titulo: 'Pagar boleto de 150 reais', vence: '2027-01-01' }],
    ['entregar relatório de histologia sexta 14h', { tipo: 'tarefa', titulo: 'Entregar relatório de histologia', vence: '2027-01-01', hora: '14:00', mat: 'his' }],
    ['comprar pão amanhã', { tipo: 'tarefa', titulo: 'Comprar pão', vence: '2026-12-31' }],
    ['prova de bioquimica dia 15', { tipo: 'tarefa', titulo: 'Prova de bioquimica', vence: '2027-01-15', mat: 'bio' }],
    ['dentista 07/01 às 8h30', { tipo: 'tarefa', titulo: 'Dentista', vence: '2027-01-07', hora: '08:30' }],
    ['consulta 3 de fevereiro às 3 da tarde', { tipo: 'tarefa', titulo: 'Consulta', vence: '2027-02-03', hora: '15:00' }],
    ['regar as plantas toda segunda e quinta', { tipo: 'tarefa', titulo: 'Regar as plantas', repete: { t: 'semana', d: [1, 4] }, vence: '2026-12-31' }],
    ['tomar vitamina todo dia às 7h', { tipo: 'tarefa', titulo: 'Tomar vitamina', repete: { t: 'dia' }, vence: '2026-12-30', hora: '07:00' }],
    ['pagar aluguel todo dia 5', { tipo: 'tarefa', titulo: 'Pagar aluguel', repete: { t: 'mes', d: 5 }, vence: '2027-01-05' }],
    ['acordar cedo de segunda a sexta', { tipo: 'tarefa', titulo: 'Acordar cedo', repete: { t: 'util' }, vence: '2026-12-30' }],
    ['ligar para a vó em 3 dias', { tipo: 'tarefa', titulo: 'Ligar para a vó', vence: '2027-01-02' }],
    ['reunião semana que vem', { tipo: 'tarefa', titulo: 'Reunião', vence: '2027-01-04' }],
    ['reunião sexta que vem', { tipo: 'tarefa', titulo: 'Reunião', vence: '2027-01-08' }],
    ['ideia: música em lá menor sobre domingo', { tipo: 'ideia', titulo: 'Música em lá menor sobre domingo' }],
    ['Lembrei daquele filme do Kubrick', { tipo: 'nota', titulo: 'Lembrei daquele filme do Kubrick' }],
  ])('%s', (s, r) => expect(e(s)).toEqual(r))

  it('não confunde ordem com dia da semana, nem duração com hora', () => {
    expect(e('pegar segunda via do diploma')).toEqual({ tipo: 'tarefa', titulo: 'Pegar segunda via do diploma' })
    expect(e('estudar 2h de histologia amanhã')).toEqual({ tipo: 'tarefa', titulo: 'Estudar 2h de histologia', vence: '2026-12-31', mat: 'his' })
    expect(e('revisar 40 cartões')).toEqual({ tipo: 'tarefa', titulo: 'Revisar 40 cartões' })
  })
  it('hora que já passou vai para amanhã', () => {
    expect(e('ligar às 9h').vence).toBe('2026-12-31')
    expect(e('ligar às 18h').vence).toBe('2026-12-30')
  })
  it('antes das 4h ainda é o dia de ontem', () => {
    expect(e('comprar pão amanhã', new Date(2026, 11, 31, 1)).vence).toBe('2026-12-31')
  })
  it('data que não existe fica no texto', () => {
    expect(e('nota 31/02 estranha')).toEqual({ tipo: 'nota', titulo: 'Nota 31/02 estranha' })
  })
  it('aguenta qualquer texto', () => {
    for (const s of ['', ' ', '🙂', 'R$', '14h', '32,50', 'pix', 'amanhã', ':', 'às', 'İstanbul sexta', 'a'.repeat(5000)]) expect(() => e(s)).not.toThrow()
    expect(e('amanhã')).toEqual({ tipo: 'tarefa', titulo: 'Amanhã', vence: '2026-12-31' })
  })
})

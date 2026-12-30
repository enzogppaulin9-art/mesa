import { expect, it } from 'vitest'
import type { Coluna, Grupo, Linha } from '../src/dados/esquema'
import { Motor } from '../src/motor/base'
import { escolher } from '../src/motor/filtro'

const colunas: Coluna[] = [
  { id: 't', nome: 'Título', tipo: 'texto' },
  { id: 'n', nome: 'Nível', tipo: 'escolha', opcoes: ['Bronze', 'Prata', 'Ouro'].map((nome, i) => ({ id: 'o' + i, nome, cor: i })) },
  { id: 'd', nome: 'Última prática', tipo: 'data' },
  { id: 'm', nome: 'Min', tipo: 'numero' },
]
const linhas = (L: Linha['v'][]): Linha[] => L.map((v, i) => ({ id: 'l' + i, criado: 1, mod: 1, base: 'b', ordem: i, v }))
const motor = new Motor(
  new Map([['b', { id: 'b', nome: 'B', base: { id: 'b', criado: 1, mod: 1, colunas }, linhas: linhas([{ t: 'Canção de água', n: 'o2', d: '2026-12-30', m: 5 }, { t: 'Baião', n: 'o0', d: '2026-12-28', m: 10 }, { t: 'Zamba', n: 'o1', m: 5 }, { t: 'Choro', n: 'o0', d: '2027-01-05' }]) }]]),
  '2026-12-30',
)
const f = (e: Grupo['e'], ...L: Grupo['L']): Grupo => ({ e, L })
const r = (filtro?: Grupo, ordens?: { col: string; desc?: boolean }[], busca?: string) => escolher(motor, 'b', { filtro, ordens }, busca).join('')

it('filtra com E, OU e grupos', () => {
  expect(r()).toBe('0123')
  expect(r(f('e', { col: 't', op: 'tem', v: 'cancao' }))).toBe('0')
  expect(r(f('e', { col: 'n', op: 'um_de', v: ['o0', 'o1'] }, { col: 'm', op: 'cheio' }))).toBe('12')
  expect(r(f('ou', { col: 'm', op: 'igual', v: 5 }, f('e', { col: 'n', op: 'um_de', v: ['o0'] }, { col: 'd', op: 'maior_i', v: '2027-01-01' })))).toBe('023')
  expect([r(f('e', { col: 'd', op: 'hoje' })), r(f('e', { col: 'd', op: 'passou' })), r(f('e', { col: 'd', op: 'prox7' })), r(f('e', { col: 'd', op: 'semana' })), r(f('e', { col: 'd', op: 'mes' }))]).toEqual(['0', '1', '03', '01', '01'])
})
it('regra incompleta ou de coluna apagada não esconde nada', () => {
  expect([r(f('e', { col: 't', op: 'tem', v: '' })), r(f('e', { col: 'xx', op: 'cheio' })), r(f('ou', { col: 'n', op: 'um_de', v: [] }))]).toEqual(['0123', '0123', '0123'])
})
it('ordena por várias colunas, com vazio no fim e escolha na ordem das opções', () => {
  expect(r(undefined, [{ col: 'n' }, { col: 't' }])).toBe('1320')
  expect(r(undefined, [{ col: 'm', desc: true }, { col: 't', desc: true }])).toBe('1203')
  expect(r(undefined, [{ col: 'd', desc: true }])).toBe('3012')
  expect(r(undefined, undefined, 'agua ouro')).toBe('0')
})

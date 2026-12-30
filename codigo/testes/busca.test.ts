import { describe, expect, it } from 'vitest'
import type { Resumo } from '../src/elo/caderno'
import { revisoes } from '../src/elo/caderno'
import { achar, indexar } from '../src/motor/busca'

describe('busca', () => {
  const I = indexar([
    { id: '1', titulo: 'Comprar corda de violão', texto: '' },
    { id: '2', titulo: 'Aula de violão', texto: 'levar a corda nova' },
    { id: '3', titulo: 'Potencial de ação', texto: 'A despolarização abre canais de sódio no axônio.' },
  ])
  const ids = (q: string) => achar(q, I).map(a => a.o.id)
  it('ignora acento e maiúscula', () => expect(ids('VIOLAO').sort()).toEqual(['1', '2']))
  it('título vale mais que o texto', () => expect(ids('corda')[0]).toBe('1'))
  it('pede todas as palavras, em qualquer ordem', () => expect(ids('sodio canais')).toEqual(['3']))
  it('mostra o trecho', () => expect(achar('axonio', I)[0]?.trecho).toContain('axônio'))
  it('não acha o que não existe', () => expect(ids('zebra')).toEqual([]))
  it('texto com símbolos não quebra', () => expect(ids('(.*[')).toEqual([]))
})

describe('revisões do Caderno', () => {
  const r = { v: 1, em: 1, dia: '2026-12-30', total: 7, min: 3, mat: { f: 5, h: 2 }, feitos: 0, novos: 10, semVer: { f: 25 }, venc: { '2026-12-29': { f: 1 }, '2026-12-30': { f: 4, h: 2 }, '2026-12-31': { h: 4 } }, mats: [], datas: [], aulas: [], pend: 0, notas: 1, ligado: true } as unknown as Resumo
  it('no mesmo dia usa a conta que o Caderno deixou', () => expect(revisoes(r, '2026-12-30')).toMatchObject({ total: 7, min: 3 }))
  it('no dia seguinte soma o que ficou, o que vence e os novos do dia', () => {
    const v = revisoes(r, '2026-12-31')
    expect(v.total).toBe(1 + 6 + 4 + 10)
    expect(v.min).toBeGreaterThan(0)
  })
})

import { describe, expect, it } from 'vitest'
import type { Linha, Tarefa, Valor } from '../src/dados/esquema'
import { feitosDe, habito } from '../src/modulos/habitos/contas'
import { convida, faixas, semanaDaVez, somar, vitorias, type Dados } from '../src/modulos/semana/contas'
import { meta } from '../src/modulos/metas/medidas'

let n = 0
const l = (base: string, v: Record<string, Valor>, id = 'x' + n++): Linha => ({ id, base, ordem: n, criado: 1, mod: 1, v })
const HOJE = '2027-01-03' // domingo
const B: Record<string, Linha[]> = {
  'm-treinos': [l('m-treinos', { data: '2026-12-28', estado: 'feito' }), l('m-treinos', { data: '2026-12-29', estado: 'pulado' }), l('m-treinos', { data: '2026-12-27', estado: 'feito' })],
  'm-corridas': [l('m-corridas', { data: '2026-12-01', km: 5 }), l('m-corridas', { data: '2026-12-10', km: 6 }), l('m-corridas', { data: '2027-01-03', km: 8.25 })],
  'm-focos': [l('m-focos', { data: '2026-12-30', min: 50, sobre: 'Anatomia' }), l('m-focos', { data: '2026-12-31', min: 40 })],
  'm-dinheiro': [l('m-dinheiro', { data: '2026-12-30', valor: -5000 }), l('m-dinheiro', { data: '2026-12-30', valor: 20000 })],
  'm-praticas': [l('m-praticas', { data: '2026-12-30', musica: ['mu1'] }), l('m-praticas', { data: '2026-12-31', musica: ['mu1'] })],
  'm-musicas': [l('m-musicas', { titulo: 'Wave' }, 'mu1')],
}
const H = [habito(l('m-habitos', { nome: 'Ler', jeito: 'todo', ini: '2026-12-01' }, 'h1'))]
const marcas = ['28', '29', '30', '31'].map(d => l('m-marcas', { data: `2026-12-${d}`, habito: ['h1'], n: 1 })).concat(['01', '02', '03'].map(d => l('m-marcas', { data: `2027-01-${d}`, habito: ['h1'], n: 1 })))
const L = (b: string) => (b === 'm-marcas' ? marcas : (B[b] ?? []))
// Uma da manhã de segunda ainda é a noite de domingo
const T = [
  { id: 't1', titulo: 'No domingo à noite', estado: 'feita', feitaEm: +new Date('2027-01-04T01:00:00') },
  { id: 't2', titulo: 'Na semana anterior', estado: 'feita', feitaEm: +new Date('2026-12-28T02:00:00') },
  { id: 't3', titulo: 'Aberta', estado: 'aberta' },
] as Tarefa[]
const x: Dados = { hoje: HOJE, L, tarefas: T, habitos: { H, G: [], R: feitosDe(H, L) }, metas: [{ ...meta(l('m-metas', { nome: 'Doar roupas', estado: 'feita', fechada: '2026-12-30' })) }], estudo: { '2026-12-28': [40, 10], '2026-12-27': [99, 9] }, semDinheiro: false }

describe('a semana', () => {
  it('qual semana rever em cada dia', () => {
    expect(['2026-12-31', '2027-01-01', '2027-01-03', '2027-01-04', '2027-01-07'].map(semanaDaVez)).toEqual(['2026-12-21', '2026-12-28', '2026-12-28', '2026-12-28', '2026-12-28'])
    expect(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06'].map(convida)).toEqual([false, true, true, true, true, false])
  })
  it('soma cada coisa só dentro da semana', () => {
    expect(somar(x, '2026-12-28', HOJE)).toEqual({ tarefas: 1, treinos: 1, km: 8.25, foco: 90, cartoes: 40, praticas: 2, habitos: 100, entrou: 20000, saiu: 5000 })
    expect(somar({ ...x, semDinheiro: true }, '2026-12-28', HOJE)).toMatchObject({ entrou: 0, saiu: 0 })
  })
  it('vitórias', () => {
    const V = vitorias(x, '2026-12-28')
    expect(V.map(v => v.diz)).toEqual(['Meta concluída: Doar roupas', '1 tarefa feita', '40 cartões revisados no Caderno', '1 h 30 min de foco', '1 treino feito', '8,25 km de corrida', '2 músicas praticadas', 'Semana completa em Ler', expect.stringMatching(/^Sobraram R\$\s150,00$/)])
    expect(V.find(v => v.k === 'km')!.mais).toBe('Sua corrida mais longa até hoje: 8,25 km')
    expect(vitorias({ ...x, semDinheiro: true }, '2026-12-28').some(v => /R\$/.test(v.diz))).toBe(false)
  })
  it('períodos dos gráficos', () => {
    const s = faixas('semanas', HOJE)
    expect([s.length, s[0], s.at(-1)]).toEqual([8, { de: '2026-11-09', ate: '2026-11-15', mes: false }, { de: '2026-12-28', ate: '2027-01-03', mes: false }])
    const a = faixas('ano', HOJE)
    expect([a.length, a[0], a.at(-1)]).toEqual([12, { de: '2026-02-01', ate: '2026-02-28', mes: true }, { de: '2027-01-01', ate: '2027-01-31', mes: true }])
  })
})

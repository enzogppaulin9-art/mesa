import { describe, expect, it } from 'vitest'
import { segunda, somaDias } from '../src/dados/datas'
import type { Linha, Tarefa, Valor } from '../src/dados/esquema'
import { bateu, constancia, feitosDe, folga, habito, marcar, parteDoDia, previsto, quandoFalado, semanaDe, sequencia } from '../src/modulos/habitos/contas'
import { andamento, fase, janela, meta, palpite, periodo, repartir, resumo, ritmo, type Fonte, type Meta } from '../src/modulos/metas/medidas'

const HOJE = '2026-12-30' // quarta
let n = 0
const L = (base: string, v: Record<string, Valor>, id = 'l' + ++n): Linha => ({ id, base, ordem: n, criado: Date.parse('2026-01-05T12:00:00'), mod: n, v })
const H = (v: Record<string, Valor>, id = 'h1') => habito(L('m-habitos', { nome: 'x', ini: '2026-12-01', ...v }, id))
const F = (...dias: string[]) => new Map(dias.map(d => [d, 1]))
const ate = (de: string, a: string) => {
  const R: string[] = []
  for (let d = de; d <= a; d = somaDias(d, 1)) R.push(d)
  return R
}

describe('hábitos', () => {
  it('conta a sequência e não cobra o dia de hoje', () => {
    const h = H({ jeito: 'todo' })
    expect(sequencia(h, F(...ate('2026-12-20', '2026-12-29')), [], HOJE)).toEqual({ agora: 10, melhor: 10, un: 'dia' })
    expect(sequencia(h, F(...ate('2026-12-20', HOJE)), [], HOJE).agora).toBe(11)
    expect(sequencia(h, F(...ate('2026-12-10', '2026-12-27')), [], HOJE)).toMatchObject({ agora: 0, melhor: 18 })
  })
  it('descanso planejado, dia fora da lista e pausa não quebram', () => {
    const G = [folga(L('m-folgas', { de: '2026-12-24', ate: '2026-12-26' }))]
    const f = F(...ate('2026-12-20', '2026-12-23'), ...ate('2026-12-27', '2026-12-29'))
    expect(sequencia(H({ jeito: 'todo' }), f, G, HOJE).agora).toBe(7)
    expect(sequencia(H({ jeito: 'todo' }), f, [], HOJE).agora).toBe(3)
    // De outro hábito: não vale para este
    expect(sequencia(H({ jeito: 'todo' }), f, [folga(L('m-folgas', { de: '2026-12-24', ate: '2026-12-26', habito: ['outro'] }))], HOJE).agora).toBe(3)
    // Só dias úteis: o fim de semana não conta
    expect(sequencia(H({ jeito: 'dias', dias: ['d1', 'd2', 'd3', 'd4', 'd5'] }), F('2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29'), [], HOJE).agora).toBe(4)
    expect(sequencia(H({ jeito: 'todo' }), F(...ate('2026-12-01', '2026-12-10')), [folga(L('m-folgas', { de: '2026-12-11', habito: ['h1'] }))], HOJE).agora).toBe(10)
  })
  it('vezes por semana: a unidade é a semana, e a primeira só cobra o que cabe', () => {
    const h = H({ jeito: 'vezes', vezes: 3, ini: '2026-12-11' }) // sexta
    const f = F('2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-16', '2026-12-18', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-28')
    expect(semanaDe(h, f, [], '2026-12-07')).toEqual({ fez: 3, alvo: 3 })
    expect(sequencia(h, f, [], HOJE)).toEqual({ agora: 3, melhor: 3, un: 'semana' })
    const g = [folga(L('m-folgas', { de: '2026-12-21', ate: '2026-12-27' }))]
    f.delete('2026-12-21'), f.delete('2026-12-22'), f.delete('2026-12-23')
    expect(sequencia(h, f, [], HOJE).agora).toBe(0)
    expect(sequencia(h, f, g, HOJE).agora).toBe(2)
  })
  it('quantidade, marca sozinho e parte do dia', () => {
    const agua = H({ quanto: 8 }, 'agua')
    const treino = H({ jeito: 'vezes', vezes: 3, auto: 'treino' }, 'treino')
    const cad = H({ auto: 'caderno' }, 'cad')
    const T: Record<string, Linha[]> = { 'm-marcas': [L('m-marcas', { data: HOJE, habito: ['agua'], n: 6 }), L('m-marcas', { data: '2026-12-29', habito: ['agua'], n: 8 })], 'm-treinos': [L('m-treinos', { data: HOJE, estado: 'feito' }), L('m-treinos', { data: '2026-12-29', estado: 'planejado' })] }
    const R = feitosDe([agua, treino, cad], b => T[b] ?? [], { '2026-12-29': [40, 12] })
    expect([bateu(agua, R.get('agua')!, HOJE), bateu(agua, R.get('agua')!, '2026-12-29')]).toEqual([false, true])
    expect([bateu(treino, R.get('treino')!, HOJE), bateu(treino, R.get('treino')!, '2026-12-29'), bateu(cad, R.get('cad')!, '2026-12-29')]).toEqual([true, false, true])
    expect(parteDoDia([agua, treino, cad], R, [], HOJE)).toBeCloseTo((0.75 + 1 + 0) / 3)
    expect(parteDoDia([treino], R, [], '2026-12-29')).toBeNull()
  })
  it('constância e previsto', () => {
    const h = H({ jeito: 'todo', ini: '2026-12-21' })
    expect(constancia(h, F('2026-12-21', '2026-12-22', '2026-12-29'), [], '2026-12-01', '2026-12-31', HOJE)).toEqual({ fez: 3, devia: 9 })
    expect(previsto(h, [], '2026-12-01', '2026-12-31')).toBe(11)
    const v = H({ jeito: 'vezes', vezes: 3, ini: '2026-12-21' })
    // Na semana de hoje ainda cabem as três
    expect(constancia(v, F('2026-12-21'), [], '2026-12-01', '2026-12-31', HOJE)).toEqual({ fez: 1, devia: 3 })
  })
  it('marcar usa um id por dia e desmarcar tira também o que veio com outro id', () => {
    const M = [L('m-marcas', { data: HOJE, habito: ['h1'], n: 1 }, 'solta')]
    expect(marcar({ id: 'h1' }, HOJE, 1, []).map(m => m.id)).toEqual(['hb-h1-20261230'])
    expect(marcar({ id: 'h1' }, HOJE, 0, M)).toMatchObject([{ id: 'solta', campos: { lixo: expect.any(Number) } }])
    expect(marcar({ id: 'h1' }, HOJE, 2, M).map(m => m.id)).toEqual(['solta', 'hb-h1-20261230'])
    expect(quandoFalado(H({ jeito: 'dias', dias: ['d1', 'd3', 'd0'] }))).toBe('seg, qua, dom')
  })
})

const M = (v: Record<string, Valor>, id = 'm' + ++n): Meta => meta(L('m-metas', { nome: 'meta', alcance: 'mes', ini: '2026-12-01', fim: '2026-12-31', ...v }, id))
const fonte = (T: Record<string, Linha[]> = {}, x: Partial<Fonte> = {}): Fonte => ({ hoje: HOJE, L: b => T[b] ?? [], M: () => null, tarefas: [], habitos: { H: [], G: [], R: new Map() }, trancada: () => false, ...x })

describe('metas', () => {
  it('períodos', () => {
    expect(periodo('semana', HOJE)).toEqual({ ini: '2026-12-28', fim: '2027-01-03' })
    expect(periodo('trimestre', '2026-05-31')).toEqual({ ini: '2026-04-01', fim: '2026-06-30' })
    expect(periodo('mes', '2028-02-10').fim).toBe('2028-02-29')
    expect(janela(M({ repete: true, alcance: 'semana', ini: '2026-01-01', fim: '2026-01-07' }), HOJE).ini).toBe(segunda(HOJE))
  })
  it('soma só o que é do período', () => {
    const T = { 'm-corridas': [L('m-corridas', { data: '2026-11-30', km: 9 }), L('m-corridas', { data: '2026-12-10', km: 10.5 }), L('m-corridas', { data: '2026-12-20', km: 5 }), L('m-corridas', { data: '2027-01-01', km: 7 })] }
    const m = M({ medida: 'km', alvo: 40 })
    const a = andamento(m, [m], fonte(T))
    expect(a).toMatchObject({ valor: 15.5, andou: '2026-12-20', serie: [['2026-12-10', 10.5], ['2026-12-20', 15.5]] })
    expect(resumo(m, a)).toBe('15,5 de 40 km')
    expect(ritmo(m, a, HOJE)).toEqual({ diz: 'Faltam 24,5 km em 2 dias, uns 13 km por dia.', atras: true })
  })
  it('limite de gasto não é meta parada nem fica pronto', () => {
    const T = { 'm-dinheiro': [L('m-dinheiro', { data: '2026-12-02', valor: -30000, categoria: 'lazer' }), L('m-dinheiro', { data: '2026-12-03', valor: -5000, categoria: 'casa' }), L('m-dinheiro', { data: '2026-12-03', valor: 90000 })] }
    const m = M({ medida: 'gasto', alvo: 400, detalhe: '{"cat":"lazer"}' })
    const a = andamento(m, [m], fonte(T))
    expect([a.valor, fase(m, a, HOJE), ritmo(m, a, HOJE)!.diz]).toEqual([300, 'ativa', 'Restam R$ 100,00, uns R$ 50,00 por dia até o fim.'])
    const s = M({ medida: 'sobra', alvo: 1000 })
    expect(andamento(s, [s], fonte(T)).valor).toBe(550)
    expect(andamento(s, [s], fonte(T, { trancada: () => true })).trancada).toBe(true)
  })
  it('músicas: nível e base harmônica são escalas separadas', () => {
    const L1 = (nivel: string, bh: string) => L('m-musicas', { titulo: 'x', nivel, bh })
    const T = { 'm-musicas': [L1('ouro', 'bh1'), L1('diamante', 'bh3'), L1('bronze', 'bh4'), L('m-musicas', { titulo: 'sem nada' })] }
    const v = (d: string) => andamento(M({ medida: 'musicas', alvo: 10, detalhe: d }), [], fonte(T)).valor
    expect([v('{"nivel":"ouro"}'), v('{"bh":"bh3"}'), v('{"nivel":"ouro","bh":"bh3"}'), v('{}'), v('{"nivel":"ouro","pct":true}')]).toEqual([2, 2, 1, 4, 50])
  })
  it('cascata: metas, tarefas e hábitos ligados, sem se perder em círculo', () => {
    const ano = M({ medida: 'marcos', alcance: 'ano', ini: '2026-01-01', mae: ['mes'] }, 'ano')
    const mes = M({ medida: 'km', alvo: 10, mae: ['ano'] }, 'mes')
    const h = H({ meta: ['ano'], ini: '2026-12-26' })
    const t = (id: string, estado: string, x = {}) => ({ id, criado: 0, mod: 0, titulo: id, estado, meta: 'ano', ...x }) as Tarefa
    const f = fonte({ 'm-corridas': [L('m-corridas', { data: '2026-12-10', km: 5 })] }, { tarefas: [t('a', 'feita', { feitaEm: Date.parse('2026-12-15T12:00') }), t('b', 'aberta'), t('c', 'aberta', { repete: { t: 'dia' } })], habitos: { H: [h], G: [], R: new Map([['h1', F('2026-12-26', '2026-12-27', '2026-12-28')]]) } })
    const a = andamento(ano, [ano, mes], f)
    expect(a.pct).toBeCloseTo((0.5 + 1 + 0 + 0.75) / 4)
    expect(a).toMatchObject({ valor: 1, alvo: 4, andou: '2026-12-28' })
    expect(resumo(ano, a)).toBe('1 de 4 partes prontas')
    const x = M({ medida: 'marcos', mae: ['y'] }, 'x')
    const y = M({ medida: 'marcos', mae: ['x'] }, 'y')
    expect(andamento(x, [x, y], fonte()).pct).toBe(0)
  })
  it('eu anoto, inclusive descendo', () => {
    const m = M({ medida: 'mao', alvo: 75, unid: 'kg', detalhe: '{"de":80}', ini: '2026-11-01', fim: '2027-01-31' }, 'peso')
    const p = (data: string, valor: number) => L('m-progresso', { data, valor, meta: ['peso'] })
    const a = andamento(m, [m], fonte({ 'm-progresso': [p('2026-12-01', 78), p('2026-11-10', 79), p('2026-12-12', 77)] }))
    expect([a.valor, a.pct, a.andou]).toEqual([77, 0.6, '2026-12-12'])
    expect(fase(m, a, HOJE)).toBe('parada')
    expect(fase(m, a, '2026-12-26')).toBe('ativa')
    expect(resumo(m, a)).toBe('77 de 75 kg')
  })
  it('meta nova não nasce parada, e a vencida é outra coisa', () => {
    const m = M({ medida: 'km', alvo: 10, ini: '2026-01-01', fim: '2026-12-31' })
    const a = andamento(m, [m], fonte())
    expect([fase(m, a, HOJE, '2026-12-28'), fase(m, a, HOJE, '2026-12-01'), fase(m, a, '2027-01-02')]).toEqual(['ativa', 'parada', 'passou'])
  })
  it('hábito: o alvo é uma parte dos dias esperados', () => {
    const h = H({ ini: '2026-12-01' })
    const m = M({ medida: 'habito', alvo: 80, detalhe: '{"habito":"h1"}' })
    const a = andamento(m, [m], fonte({}, { habitos: { H: [h], G: [], R: new Map([['h1', F(...ate('2026-12-01', '2026-12-10'))]]) } }))
    expect([a.valor, a.alvo, resumo(m, a)]).toEqual([10, 25, '10 de 25 dias'])
    expect(andamento(m, [m], fonte()).erro).toMatch(/excluído/)
  })
  it('reparte o que falta', () => {
    const m = M({ medida: 'km', alcance: 'ano', alvo: 500, ini: '2027-01-01', fim: '2027-12-31', nome: 'Correr' })
    const a = andamento(m, [m], fonte())
    expect(repartir(m, 'trimestre', a, HOJE).map(p => [p.nome, p.ini, p.alvo])).toEqual([['Correr, 1º trimestre', '2027-01-01', 125], ['Correr, 2º trimestre', '2027-04-01', 125], ['Correr, 3º trimestre', '2027-07-01', 125], ['Correr, 4º trimestre', '2027-10-01', 125]])
    expect(repartir(m, 'mes', a, HOJE)).toHaveLength(12)
  })
  it('entende o nome da meta', () => {
    const mats = [{ id: 'an', nome: 'Anatomia' }]
    expect(palpite('Correr 500 km em 2027')).toEqual({ medida: 'km', alvo: 500, alcance: 'ano' })
    expect(palpite('Correr 500 km em 2027', [], '2026-12-30')).toEqual({ medida: 'km', alvo: 500, alcance: 'ano', ini: '2027-01-01', fim: '2027-12-31' })
    expect(palpite('Correr 500 km em 2026', [], '2026-12-30')).toEqual({ medida: 'km', alvo: 500, alcance: 'ano' })
    expect(palpite('Ler 2 livros em março', [], '2026-12-30')).toMatchObject({ alvo: 2, alcance: 'mes', ini: '2027-03-01', fim: '2027-03-31' })
    expect(palpite('Ler 2 livros em dezembro', [], '2026-12-30').ini).toBeUndefined()
    expect(palpite('Estudar 20h de anatomia por mês', mats)).toEqual({ medida: 'foco', alvo: 20, cfg: { mat: 'an', sobre: 'Anatomia' }, alcance: 'mes', repete: true })
    expect(palpite('Ter 10 músicas em Ouro')).toMatchObject({ medida: 'musicas', alvo: 10, cfg: { nivel: 'ouro' } })
    expect(palpite('Tirar 5 músicas BH3')).toMatchObject({ medida: 'musicas', alvo: 5, cfg: { bh: 'bh3' } })
    expect(palpite('Juntar R$ 5.000 este ano')).toEqual({ medida: 'sobra', alvo: 5000, alcance: 'ano' })
    expect(palpite('Gastar no máximo 800 reais por mês')).toEqual({ medida: 'gasto', alvo: 800, alcance: 'mes', repete: true })
    expect(palpite('Treinar 12 vezes no mês')).toEqual({ medida: 'treinos', alvo: 12, alcance: 'mes' })
    expect(palpite('Ler 6 livros este semestre')).toEqual({ medida: 'mao', alvo: 6, unid: 'livros' })
    expect(palpite('Passar em fisiologia')).toEqual({})
  })
})

describe('estados da meta', () => {
  const m = (v: Partial<Meta>) => ({ id: 'm', nome: 'M', alcance: 'mes', ini: '2026-12-01', fim: '2026-12-31', repete: false, medida: 'mao', cfg: {}, alvo: 10, unid: '', estado: 'ativa', notas: '', ...v }) as Meta
  const a = (pct: number) => ({ valor: pct * 10, pct, ini: '2026-12-01', fim: '2026-12-31', serie: [], andou: '2026-12-29' }) as unknown as Parameters<typeof fase>[1]
  it('a que recomeça não pede para concluir, e o limite de gasto só dá certo no fim', () => {
    expect(fase(m({}), a(1), '2026-12-30')).toBe('chegou')
    expect(fase(m({ repete: true }), a(1.2), '2026-12-30')).toBe('batida')
    expect(fase(m({ medida: 'gasto' }), a(1), '2026-12-30')).toBe('ativa')
    expect(fase(m({ medida: 'gasto' }), a(1.1), '2026-12-30')).toBe('estourou')
    expect(fase(m({ medida: 'gasto' }), a(0.9), '2027-01-02')).toBe('chegou')
    expect(fase(m({ medida: 'gasto' }), a(1.1), '2027-01-02')).toBe('passou')
  })
})

import { describe, expect, it } from 'vitest'
import type { Base, Coluna, Linha } from '../src/dados/esquema'
import { lerCelula, Motor, mostrar, type Planilha } from '../src/motor/base'
import { Data, Erro, ErroEscrita, guardarFormula, mostrarFormula, texto } from '../src/motor/formula'

const reg = { criado: 1, mod: 1 }
const plan = (id: string, nome: string, colunas: Coluna[], linhas: Linha['v'][], total?: Base['total']): Planilha => ({
  id,
  nome,
  base: { ...reg, id, colunas, total },
  linhas: linhas.map((v, i) => ({ ...reg, id: `${id}${i}`, base: id, ordem: i, v })),
})
const status = { id: 'st', nome: 'Status', tipo: 'escolha', opcoes: [{ id: 'f', nome: 'Feito', cor: 1 }, { id: 'x', nome: 'Falhou', cor: 7 }] } as Coluna
const cron = plan(
  'cr',
  'Cronograma',
  [{ id: 'd', nome: 'Data', tipo: 'data' }, { id: 'cx', nome: 'Caixa (item)', tipo: 'texto' }, status, { id: 'min', nome: 'Min', tipo: 'numero' }],
  [
    { d: '2026-12-08', cx: 'L1', st: 'f', min: 40 },
    { d: '2026-12-09', cx: 'L1', st: 'x', min: 20 },
    { d: '2026-12-10', cx: 'L1', st: 'f', min: 15 },
    { d: '2026-12-11', cx: 'L2', st: 'f', min: 30 },
    { d: '2026-12-12', cx: 'L2', min: 5 },
  ],
)
const NOMES: Record<string, string> = { 'Cronograma.Data': 'cr.d', 'Cronograma.Caixa (item)': 'cr.cx', 'Cronograma.Status': 'cr.st', 'Cronograma.Min': 'cr.min', Item: 'it', Estudado: 'es', Valor: 'va', A: 'a', B: 'b', F: 'f', Status: 'st', Min: 'min' }
const g = (f: string) => guardarFormula(f, (b, c) => NOMES[b ? `${b}.${c}` : c] ?? (() => { throw new ErroEscrita(`Não achei a coluna ${c}.`) })())
/** Calcula uma fórmula solta em uma planilha com colunas A e B */
const faz = (f: string, v: Linha['v'] = {}) => {
  const p = plan('p', 'Solta', [{ id: 'a', nome: 'A', tipo: 'numero' }, { id: 'b', nome: 'B', tipo: 'texto' }, { id: 'f', nome: 'F', tipo: 'formula', f: g(f) }], [v])
  return texto(new Motor(new Map([['cr', cron], ['p', p]]), '2026-12-30').valor('p', 0, 'f'))
}

describe('fórmulas', () => {
  it('contas, ordem e sinais', () => {
    expect(['=1+2*3^2', '=-2^2', '=(1+2)*3', '=50%*10', '=10/4', '=0,1+0,2', '=7-3-2', '=2*-3', '=1,5*2', '=ABS(-1,5*2)', '=MAX(1,2,3)', '=ARRED(2,345;2)', '=ARRED(-2,5;0)', '=MOD(-3;5)'].map(f => faz(f))).toEqual(['19', '4', '9', '5', '2,5', '0,3', '2', '-6', '3', '3', '3', '2,35', '-3', '2'])
  })
  it('textos, comparações e condições', () => {
    expect(['="a"&1&"b"', '="Feito"="feito"', '=SE(2>1;"sim";"não")', '=IF([B]="","vazio","tem")', '=SEERRO(1/0;"—")', '=E(1=1;2>1)', '=OU(FALSO;1>2)', '=ESCOLHER(3;"a";"b";"c")', '=SES(1>2;"x";VERDADEIRO;"y")', '="diz ""oi"""', '=UNIRTEXTO(" ";1;"a";"";"b")', '=1<>2'].map(f => faz(f))).toEqual(['a1b', 'Sim', 'sim', 'vazio', '—', 'Sim', 'Não', 'c', 'y', 'diz "oi"', 'a b', 'Sim'])
  })
  it('datas', () => {
    expect(['=HOJE()', '=HOJE()+3', '=DATA(2027;1;1)-HOJE()', '=TEXTO(HOJE();"dd/mm")', '=TEXTO(HOJE();"dddd")', '=DIA.DA.SEMANA(HOJE())', '=WEEKDAY(TODAY(),2)', '=FIMMÊS(HOJE();2)', '=NÚMSEMANA(HOJE())', '=MÊS("05/11/2026")', '=TEXT(1234.5,"#,##0.00")', '=TEXTO(0,256;"0%")', '=TEXTO(0,256;"0,0%")', '=TEXTO(1234,5;"R$ #.##0,00")'].map(f => faz(f))).toEqual(['30/12/2026', '02/01/2027', '2', '30/12', 'quarta-feira', '4', '3', '28/02/2027', '53', '11', '1.234,50', '26%', '25,6%', 'R$ 1.234,50'])
  })
  it('conta em outra planilha com condições', () => {
    expect(faz('=CONT.SES([Cronograma].[Caixa (item)];"L1";[Cronograma].[Status];"Feito")')).toBe('2')
    expect(faz('=SOMASES([Cronograma].[Min];[Cronograma].[Data];">09/12/2026")')).toBe('50')
    expect(faz('=CONT.SE([Cronograma].[Status];"")')).toBe('1')
    expect(faz('=CONT.SE([Cronograma].[Status];"<>Feito")')).toBe('2')
    expect(faz('=CONT.SE([Cronograma].[Caixa (item)];"l*")')).toBe('5')
    expect(faz('=MÁXIMOSES([Cronograma].[Data];[Cronograma].[Status];"Feito")')).toBe('11/12/2026')
    expect(faz('=PROCX("L2";[Cronograma].[Caixa (item)];[Cronograma].[Min])')).toBe('30')
    expect(faz('=SUM([Cronograma].[Min])/SOMASE([Cronograma].[Status];"Feito";[Cronograma].[Min])')).toBe('1,29411764706')
  })
  it('a repetição espaçada das planilhas dele: caixa, última e próxima revisão', () => {
    const cols: Coluna[] = [
      { id: 'it', nome: 'Item', tipo: 'texto' },
      { id: 'es', nome: 'Estudado', tipo: 'data' },
      { id: 'cx', nome: 'Caixa', tipo: 'formula', f: g('=MIN(5,1+COUNTIFS([Cronograma].[Caixa (item)],[Item],[Cronograma].[Status],"Feito",[Cronograma].[Data],">"&SUMPRODUCT(MAX(([Cronograma].[Caixa (item)]=[Item])*([Cronograma].[Status]="Falhou")*[Cronograma].[Data]))))') },
      { id: 'ul', nome: 'Última', tipo: 'formula', f: g('=MAX([Estudado],SUMPRODUCT(MAX(([Cronograma].[Caixa (item)]=[Item])*(([Cronograma].[Status]="Feito")+([Cronograma].[Status]="Falhou"))*[Cronograma].[Data])))') },
    ]
    const p = plan('p', 'Caixas', [...cols, { id: 'pr', nome: 'Próxima', tipo: 'formula', f: '[[ul]] + ESCOLHER([[cx]]; 1; 3; 7; 14; 30)' }], [{ it: 'L1', es: '2026-12-08' }, { it: 'L2', es: '2026-12-11' }, { it: 'L9', es: '2026-12-20' }])
    const m = new Motor(new Map([['cr', cron], ['p', p]]), '2026-12-30')
    expect([0, 1, 2].map(i => ['cx', 'ul', 'pr'].map(c => texto(m.valor('p', i, c))))).toEqual([['2', '10/12/2026', '13/12/2026'], ['2', '11/12/2026', '14/12/2026'], ['1', '20/12/2026', '21/12/2026']])
  })
  it('saldo, linha de cima e total', () => {
    const p = plan('p', 'Gastos', [{ id: 'va', nome: 'Valor', tipo: 'moeda' }, { id: 's', nome: 'Saldo', tipo: 'formula', f: g('=ACUMULADO([Valor])') }, { id: 'z', nome: 'Z', tipo: 'formula', f: 'ANTERIOR([[z]]) + 1' }], [{ va: 1010 }, { va: 2020 }, {}, { va: -30 }], { va: '=SOMA([[va]])', s: '=[[va]] / 2', z: 'Fim' })
    const m = new Motor(new Map([['p', p]]))
    expect([0, 1, 2, 3].map(i => m.valor('p', i, 's'))).toEqual([10.1, 30.3, 30.3, 30])
    expect(m.valor('p', 3, 'z')).toBe(4)
    expect([m.total('p', 'va'), m.total('p', 's'), m.total('p', 'z')]).toEqual([30, 15, 'Fim'])
  })
  it('dez mil linhas olhando para cima e saldo não travam', () => {
    const p = plan('p', 'G', [{ id: 'va', nome: 'V', tipo: 'numero' }, { id: 'z', nome: 'Z', tipo: 'formula', f: 'ANTERIOR([[z]]) + [[va]]' }, { id: 's', nome: 'S', tipo: 'formula', f: 'ACUMULADO([[va]])' }, { id: 'k', nome: 'K', tipo: 'formula', f: 'CONT.SE([[va]]; [[va]])' }], Array.from({ length: 10000 }, (_, i) => ({ va: i % 100 })))
    const m = new Motor(new Map([['p', p]]))
    const t = performance.now()
    expect([m.valor('p', 9999, 'z'), m.valor('p', 9999, 's'), m.tudo('p', 'k').length, m.valor('p', 5, 'k')]).toEqual([495000, 495000, 10000, 100])
    expect(performance.now() - t).toBeLessThan(900)
  })
  it('conta que depende dela mesma avisa em vez de travar', () => {
    const p = plan('p', 'G', [{ id: 'a', nome: 'A', tipo: 'formula', f: '[[b]] + 1' }, { id: 'b', nome: 'B', tipo: 'formula', f: 'SOMA([[a]])' }], [{}, {}])
    const m = new Motor(new Map([['p', p]]))
    expect(m.valor('p', 0, 'a')).toBeInstanceOf(Erro)
    expect(texto(m.valor('p', 0, 'a'))).toContain('depende dela mesma')
  })
  it('erros dizem o que fazer', () => {
    const erro = (f: string) => {
      try {
        g(f)
      } catch (e) {
        return (e as Error).message
      }
    }
    expect(['=SOMA(1;2', '=1+', '=Valor*2', '=FOO(1)', '="abc', '=[Nada]', '=1+1)', '=SE(1)', '=[Valor'].map(erro)).toEqual([
      'Faltou fechar um parêntese.', 'A fórmula parou no meio.', 'Não entendi "Valor". Nome de coluna vai entre colchetes, e texto entre aspas.', 'A função FOO não existe aqui.', 'Faltou fechar as aspas.',
      'Não achei a coluna Nada.', 'Tem um parêntese fechando a mais.', 'SE precisa de 2 a 3 partes entre parênteses.', 'Faltou fechar o colchete de uma coluna.',
    ])
    expect(faz('=1/0')).toBe('Não dá para dividir por zero.')
    expect(faz('="abc"*2')).toBe('"abc" não é um número.')
  })
  it('guarda com ids e mostra com nomes', () => {
    const f = g('=if([A]>1,5; sum([Cronograma].[Min]) ; -[A]&"x;y [A] 1.5")')
    expect(f).toBe('SE([[a]] > 1.5; SOMA([[cr.min]]); -[[a]] & "x;y [A] 1.5")')
    const volta = mostrarFormula(f, (b, c) => `[${Object.entries(NOMES).find(([, v]) => v === (b ? `${b}.${c}` : c))![0].replace('.', '].[')}]`)
    expect(volta).toBe('SE([A] > 1,5; SOMA([Cronograma].[Min]); -[A] & "x;y [A] 1.5")')
    expect(g(volta)).toBe(f)
  })
})
describe('células', () => {
  const c = (tipo: Coluna['tipo'], x: Partial<Coluna> = {}): Coluna => ({ id: 'c', nome: 'C', tipo, ...x })
  it('lê o que foi digitado', () => {
    expect([lerCelula('1.234,5', c('numero')), lerCelula('25', c('numero', { fmt: 'porcento' })), lerCelula('25%', c('numero')), lerCelula('-R$ 40,00', c('moeda')), lerCelula('(12,50)', c('moeda')), lerCelula('8/1/27', c('data')), lerCelula('31/02/2027', c('data')), lerCelula('x', c('caixa')), lerCelula('não', c('caixa')), lerCelula('feito', { ...status }), lerCelula('Pulado', { ...status }), lerCelula('Pulado', { ...status }, () => 'novo'), lerCelula('  ', c('texto'))]).toEqual([1234.5, 0.25, 0.25, -4000, -1250, '2027-01-08', null, true, undefined, 'f', null, 'novo', undefined])
  })
  it('mostra no formato certo', () => {
    expect([mostrar(0.3209876543, c('formula', { fmt: 'porcento' })), mostrar(1, c('numero', { fmt: 'porcento' })), mostrar(12.5, c('moeda')), mostrar(new Data(46386), c('formula')), mostrar(46386, c('formula', { fmt: 'data' })), mostrar(1234.5, c('numero')), mostrar(2, c('numero', { casas: 2 })), mostrar(null, c('texto'))]).toEqual(['32,1%', '100%', 'R$ 12,50', '30/12/2026', '30/12/2026', '1.234,5', '2,00', ''])
  })
})

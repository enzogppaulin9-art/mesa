import 'fake-indexeddb/auto'
import { unzipSync, strFromU8 } from 'fflate'
import { beforeEach, describe, expect, it } from 'vitest'
import { bd } from '../src/dados/banco'
import { lerCopia, montarCopia, restaurar } from '../src/dados/copia'
import type { Coluna } from '../src/dados/esquema'
import { gravar, mudar } from '../src/dados/gravar'
import { apagarDeVez, excluirPagina, noLixo, restaurarDoLixo } from '../src/dados/lixeira'
import { carregarLinhas, folha, motorDe } from '../src/dados/vivo'
import { ligacoes, paraMarkdown, soTexto } from '../src/modulos/paginas/markdown'
import { escreverCsv, lerCsv } from '../src/planilha/csv'

beforeEach(async () => {
  for (const t of bd.tables) await t.clear()
})
const pag = (id: string, nome: string, pai?: string, tipo: 'texto' | 'planilha' = 'texto') => ({ tabela: 'paginas' as const, id, campos: { nome, pai, tipo, ordem: 1 } })
const colunas: Coluna[] = [
  { id: 'n', nome: 'Nome', tipo: 'texto' },
  { id: 'v', nome: 'Valor', tipo: 'moeda' },
  { id: 'd', nome: 'Dobro', tipo: 'formula', f: '[[v]] * 2' },
]
let k = 0
async function planilha() {
  const id = 'gastos' + ++k
  await gravar([pag(id, 'Gastos/2026', undefined, 'planilha'), { tabela: 'bases', id, campos: { colunas } }, ...[['Pão', 850], ['Café', 1200]].map(([n, v], i) => ({ tabela: 'linhas' as const, id: `${id}l${i}`, campos: { base: id, ordem: i, v: { n: n as string, v: v as number } } }))])
  return id
}

describe('linhas de planilha', () => {
  it('grava só a célula mudada, desfaz e mantém o que veio de outra janela', async () => {
    const b = await planilha()
    await carregarLinhas(b)
    const volta = await mudar('linhas', b + 'l0', { v: { v: 900 } })
    await mudar('linhas', b + 'l0', { v: { n: 'Pão francês' } })
    expect(folha(b)!.linhas.map(l => l.v)).toEqual([{ n: 'Pão francês', v: 900 }, { n: 'Café', v: 1200 }])
    await volta()
    const l = (await bd.linhas.get(b + 'l0'))!
    expect(l.v).toEqual({ n: 'Pão francês', v: 850 })
    expect(Object.keys(l.r!).sort()).toEqual(['*', 'v.n', 'v.v'])
    await mudar('linhas', b + 'l0', { v: { v: undefined } })
    expect((await bd.linhas.get(b + 'l0'))!.v).toEqual({ n: 'Pão francês' })
    await gravar([{ tabela: 'linhas', id: b + 'l1', campos: { ordem: -1 } }])
    expect(folha(b)!.linhas.map(l => l.v.n)).toEqual(['Café', 'Pão francês'])
  })
})
describe('lixeira de páginas', () => {
  it('leva e traz as páginas de dentro, e apagar de vez leva as linhas', async () => {
    const b = await planilha()
    await gravar([pag('a', 'A'), pag('a1', 'A1', 'a'), pag('a2', 'A2', 'a1'), { tabela: 'paginas', id: b, campos: { pai: 'a2' } }])
    await excluirPagina('a1')
    expect((await noLixo()).map(x => [x.nome, x.que])).toEqual([['A1', 'Página com 2 páginas dentro']])
    await restaurarDoLixo((await noLixo())[0]!)
    expect((await bd.paginas.toArray()).filter(p => p.lixo)).toEqual([])
    await excluirPagina('a1')
    await excluirPagina('a')
    const [a, a1] = await noLixo()
    await apagarDeVez([a!])
    expect([await bd.paginas.count(), await bd.linhas.count(), await bd.bases.count(), a1?.nome]).toEqual([0, 0, 0, 'A1'])
  })
  it('restaurar uma página cuja página de cima foi apagada põe ela no começo', async () => {
    await gravar([pag('a', 'A'), pag('b', 'B', 'a')])
    await excluirPagina('b')
    // Ninguém exclui duas no mesmo milésimo: iguais, seriam uma exclusão só
    await new Promise(k => setTimeout(k, 3))
    await excluirPagina('a')
    await restaurarDoLixo((await noLixo()).find(x => x.nome === 'B')!)
    expect((await bd.paginas.get('b'))!.pai).toBeUndefined()
  })
})
const T = (text: string, styles = {}) => ({ type: 'text', text, styles })
const blocos = [
  { id: '1', type: 'heading', props: { level: 2 }, content: [T('Compras')], children: [] },
  { id: '2', type: 'checkListItem', props: { checked: true }, content: [T('pão '), T('integral', { bold: true })], children: [{ id: '3', type: 'bulletListItem', props: {}, content: [T('do *João*')], children: [] }] },
  { id: '4', type: 'paragraph', props: {}, content: [T('ver '), { type: 'pagina', props: { id: 'x1', nome: 'Velho' } }, { type: 'link', href: 'https://a.b', content: [T('site')] }], children: [] },
  { id: '5', type: 'table', props: {}, content: { type: 'tableContent', rows: [{ cells: [[T('a')], [T('b')]] }, { cells: [{ type: 'tableCell', content: [T('1|2')] }, [T('3')]] }] }, children: [] },
  { id: '6', type: 'numberedListItem', props: {}, content: [T('um')], children: [] },
  { id: '7', type: 'numberedListItem', props: {}, content: [T('dois')], children: [] },
  { id: '8', type: 'image', props: { url: 'anexo:im1', name: 'foto.png' }, children: [] },
]
describe('backup com páginas', () => {
  it('Markdown, texto e ligações', () => {
    const nome = (id: string) => (id === 'x1' ? 'Novo nome' : undefined)
    expect(paraMarkdown(blocos, nome)).toBe('### Compras\n\n- [x] pão **integral**\n  - do \\*João\\*\n\nver [[Novo nome]][site](https://a.b)\n\n| a | b |\n| --- | --- |\n| 1\\|2 | 3 |\n\n1. um\n2. dois\n\n![foto.png](anexo:im1)\n')
    expect(soTexto(blocos, nome)).toBe('Compras\npão integral\ndo *João*\nver Novo nomesite\na b\n1|2 3\num\ndois\nfoto.png')
    expect(ligacoes(blocos)).toEqual(['x1'])
  })
  it('vai e volta com páginas, planilhas e arquivos', async () => {
    const b = await planilha()
    await gravar([pag('p', 'Minha página'), { tabela: 'paginas', id: 'p', campos: { blocos, tags: ['casa'] } }, pag('q', 'Minha página', 'p'), { tabela: 'anexos', id: 'im1', campos: { nome: 'foto.png', tipo: 'image/png', bytes: 3 } }])
    await bd.arquivos.put({ id: 'im1', blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }) })
    const zip = new Uint8Array(await (await montarCopia()).arrayBuffer())
    const Z = unzipSync(zip)
    expect(Object.keys(Z).filter(n => /^(paginas|anexos)/.test(n)).sort()).toEqual(['anexos/im1-foto.png', 'paginas/Gastos 2026.csv', 'paginas/Minha página.md', 'paginas/Minha página/Minha página.md'])
    expect(strFromU8(Z['paginas/Gastos 2026.csv']!).replace('\ufeff', '')).toBe('Nome;Valor;Dobro\r\nPão;R$ 8,50;17\r\nCafé;R$ 12,00;24')
    expect(strFromU8(Z['paginas/Minha página.md']!)).toContain('](../anexos/im1-foto.png)')
    for (const t of bd.tables) await t.clear()
    const l = lerCopia(zip)
    expect(await restaurar(l.copia, 'juntar', l.arquivos)).toBe(7)
    expect([(await bd.linhas.get(b + 'l1'))!.v, (await bd.paginas.get('p'))!.blocos, await bd.arquivos.count()]).toEqual([{ n: 'Café', v: 1200 }, blocos, 1])
  })
  it('voltar a um backup esvazia a célula que não existia nele', async () => {
    const b = await planilha()
    const l = lerCopia(new Uint8Array(await (await montarCopia()).arrayBuffer()))
    await mudar('linhas', b + 'l0', { v: { d: 'x', n: 'Mudou' } })
    await restaurar(l.copia, 'trocar')
    expect((await bd.linhas.get(b + 'l0'))!.v).toEqual({ n: 'Pão', v: 850 })
    expect((await motorDe([b])).P.get(b)!.linhas.length).toBe(2)
  })
})
describe('CSV', () => {
  it('descobre o separador, aceita aspas e não vira fórmula no Excel', () => {
    expect(lerCsv('a;b\r\n"x;""y""";2\r\n')).toEqual([['a', 'b'], ['x;"y"', '2']])
    expect(lerCsv('a,b\n1,"2,5"')).toEqual([['a', 'b'], ['1', '2,5']])
    expect(lerCsv('a\tb\n1\t2')).toEqual([['a', 'b'], ['1', '2']])
    expect(escreverCsv(['a'], [['=1+1'], ['-5,2'], ['- item'], [null]])).toBe("\ufeffa\r\n'=1+1\r\n-5,2\r\n'- item\r\n")
  })
})

import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { IDBFactory } from 'fake-indexeddb'
import { unzipSync, strFromU8 } from 'fflate'
import { describe, expect, it, vi } from 'vitest'
import type { Item, SyncAdapter } from '../src/sync/SyncAdapter'

// Nos testes, cada leitura do relógio é mais nova que a anterior: quem escreve depois sempre vence. No mesmo
// milésimo de segundo, o desempate seria pelo nome do aparelho, que é sorteado
const agora = Date.now.bind(Date)
let ultima = 0
Date.now = () => (ultima = Math.max(ultima + 1, agora()))

const servidor = (): SyncAdapter => {
  let n = 0
  const I = new Map<string, [number, string]>()
  return {
    ler: async (d, a) => ({ ate: a || n, mais: false, era: 'e', itens: [...I].filter(([, [r]]) => r > d).map(([k, [, v]]) => [k, v] as Item) }),
    mandar: async (r, L) => (r !== n ? null : (n++, L.forEach(([k, v]) => I.set(k, [n, v])), n)),
    arquivos: async () => new Set<string>(), lerArquivo: async () => null, mandarArquivo: async () => {}, tirarArquivos: async () => {}, aparelhos: async () => ({ bytes: 0, L: [] }), sair: async () => {}, apagarTudo: async () => {},
  }
}
async function aparelho() {
  Dexie.dependencies.indexedDB = new IDBFactory()
  vi.resetModules()
  const [banco, gravar, volta, cifra, modulo, tranca, copia, cofre, vivo] = await Promise.all([import('../src/dados/banco'), import('../src/dados/gravar'), import('../src/sync/volta'), import('../src/sync/cifra'), import('../src/modulos/nucleo/modulo'), import('../src/app/tranca'), import('../src/dados/copia'), import('../src/dados/cofre'), import('../src/dados/vivo')])
  await banco.bd.open()
  await tranca.comecarTranca()
  const k = await cifra.chavesDe('segredo-de-teste')
  const cru = (id: string) =>
    banco.bd.transaction('r', banco.bd.linhas, async t => {
      cofre.crua(t)
      return (await banco.bd.linhas.get(id))?.v
    })
  return {
    ...gravar, ...modulo, ...copia, ...tranca, bd: banco.bd, cofre, vivo, cru, banco,
    liga: () => volta.comecarLigacao({ ref: 'x', chave: 'x', seg: 'segredo-de-teste' }),
    async volta(A: SyncAdapter) {
      await volta.darVolta(A, k)
      await tranca.arruma()
    },
    ve: async (id: string) => (await banco.bd.linhas.get(id))?.v,
    gasto: (id: string, valor: number) => gravar.gravar([modulo.novaLinhaDe('m-dinheiro', { data: '2027-01-02', descricao: 'Lanche', valor }, id)]),
  }
}
const espera = () => new Promise(r => setTimeout(r, 60))
vi.setConfig({ testTimeout: 60000 })

describe('cofre', () => {
  it('com o PIN, os valores ficam cifrados no banco, somem fechados e voltam ao abrir', async () => {
    const a = await aparelho()
    await a.garantir('dinheiro')
    await a.gasto('g1', -1250)
    await a.gravar([{ tabela: 'linhas', id: 'fora', campos: { base: 'outra', ordem: 1, v: { x: 'livre' } } }])
    const cod = await a.ligar('4321')
    expect(cod).toMatch(/^.{4}-.{4}-.{4}$/)
    const c = await a.cru('g1')
    expect(Object.values(c!).every(a.cofre.cifrada)).toBe(true)
    expect(JSON.stringify(c)).not.toContain('Lanche')
    expect(await a.cru('fora')).toEqual({ x: 'livre' })
    expect(await a.ve('g1')).toMatchObject({ descricao: 'Lanche', valor: -1250 })
    // Editar aberto grava cifrado
    await a.gravar([a.celulas('g1', { valor: -900 })])
    expect(a.cofre.cifrada((await a.cru('g1'))!.valor)).toBe(true)
    a.fechar()
    await espera()
    expect(a.cofre.cifrada((await a.ve('g1'))!.valor)).toBe(true)
    expect((await a.linhasDe('m-dinheiro')).find(l => l.id === 'g1')!.v).toEqual({})
    // Fechado, um gasto novo entra e é cifrado quando abrir
    await a.gasto('g2', -300)
    expect(await a.tentar('0000')).toBe('nao')
    expect(await a.tentar('4321')).toBe('sim')
    expect(await a.ve('g1')).toMatchObject({ valor: -900 })
    expect(a.cofre.cifrada((await a.cru('g2'))!.valor)).toBe(true)
    // Trocar o PIN não cifra de novo; o antigo deixa de valer
    const antes = await a.cru('g1')
    await a.ligar('9999')
    expect(await a.cru('g1')).toEqual(antes)
    a.fechar()
    await espera()
    expect(await a.tentar('4321')).toBe('nao')
    expect(await a.tentar('9999')).toBe('sim')
    await a.desligar()
    expect(await a.cru('g1')).toMatchObject({ descricao: 'Lanche', valor: -900 })
  })
  it('o código de recuperação abre e desliga o PIN', async () => {
    const a = await aparelho()
    await a.garantir('dinheiro')
    await a.gasto('g1', -1250)
    const cod = await a.ligar('4321')
    a.fechar()
    await espera()
    expect(await a.tentar(cod.toLowerCase(), true)).toBe('sim')
    expect(await a.cru('g1')).toMatchObject({ valor: -1250 })
  })
  it('PIN antigo, que só escondia, continua valendo e passa a cifrar quando a pessoa manda', async () => {
    const a = await aparelho()
    await a.garantir('dinheiro')
    await a.gasto('g1', -1250)
    const resumo = async (s: string) => {
      const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(s), 'PBKDF2', false, ['deriveBits'])
      return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('sal'), iterations: 210000 }, k, 256))))
    }
    await a.banco.poeConf('tranca', { sal: 'sal', pin: await resumo('1111'), rec: await resumo('ABCD') })
    await a.comecarTranca()
    expect(a.fechado('dinheiro')).toBe(true)
    expect(await a.tentar('2222')).toBe('nao')
    expect(await a.tentar('1111')).toBe('sim')
    expect(a.podeCifrar()).toBe(true)
    expect(await a.cru('g1')).toMatchObject({ valor: -1250 })
    await a.cifrarAgora()
    expect(a.cofre.cifrada((await a.cru('g1'))!.valor)).toBe(true)
    a.fechar()
    await espera()
    expect(await a.tentar('1111')).toBe('sim')
  })
  it('o PIN de um aparelho vale no outro, e a célula mudada nos dois lados se junta fechada', async () => {
    const S = servidor()
    const [a, b] = [await aparelho(), await aparelho()]
    await a.garantir('dinheiro')
    await a.gasto('g1', -1250)
    await a.liga()
    await b.liga()
    await a.volta(S)
    await b.volta(S)
    expect(await b.ve('g1')).toMatchObject({ valor: -1250 })
    await a.ligar('4321')
    await a.volta(S)
    await b.volta(S)
    await espera()
    expect(b.fechado('dinheiro')).toBe(true)
    expect(b.cofre.cifrada((await b.cru('g1'))!.valor)).toBe(true)
    expect(await b.tentar('4321')).toBe('sim')
    await a.gravar([a.celulas('g1', { descricao: 'Almoço' })])
    await b.gravar([b.celulas('g1', { valor: -2000 })])
    b.fechar()
    await espera()
    for (const x of [a, b, a]) await x.volta(S)
    expect(await a.ve('g1')).toMatchObject({ descricao: 'Almoço', valor: -2000 })
    // Desligar em um desliga nos dois
    await a.desligar()
    await a.volta(S)
    await b.volta(S)
    await espera()
    expect(b.fechado('dinheiro')).toBe(false)
    expect(await b.cru('g1')).toMatchObject({ descricao: 'Almoço', valor: -2000 })
  })
  it('PINs diferentes nos dois aparelhos: pede os dois uma vez, e depois vale um só', async () => {
    const S = servidor()
    const [a, b] = [await aparelho(), await aparelho()]
    await a.garantir('dinheiro')
    await b.garantir('dinheiro')
    await a.gasto('ga', -100)
    await b.gasto('gb', -200)
    await a.ligar('1111')
    await new Promise(r => setTimeout(r, 5))
    await b.ligar('2222')
    await a.liga()
    await b.liga()
    for (const x of [a, b, a, b]) await x.volta(S)
    await espera()
    // Vale o PIN mais novo. No aparelho A, ele ainda não abriu
    a.fechar()
    await espera()
    expect(await a.tentar('2222')).toBe('sim')
    expect(await a.ve('gb')).toMatchObject({ valor: -200 })
    expect(a.cofre.cifrada((await a.ve('ga'))!.valor)).toBe(true)
    expect(a.estadoTranca().outra).toBe(true)
    expect(await a.tentar('1111')).toBe('sim')
    expect(await a.ve('ga')).toMatchObject({ valor: -100 })
    expect(a.estadoTranca().outra).toBe(false)
    for (const x of [a, b]) await x.volta(S)
    b.fechar()
    await espera()
    expect(await b.tentar('2222')).toBe('sim')
    expect(await b.ve('ga')).toMatchObject({ valor: -100 })
  })
  it('backup com PIN leva os valores cifrados e abre em outro aparelho com o PIN de antes', async () => {
    const a = await aparelho()
    await a.garantir('dinheiro')
    await a.gasto('g1', -1250)
    await a.fotografar('dia')
    await a.ligar('4321')
    const zip = new Uint8Array(await (await a.montarCopia(null)).arrayBuffer())
    const Z = unzipSync(zip)
    expect(strFromU8(Z['mesa.json']!)).not.toContain('Lanche')
    expect(Object.keys(Z).some(n => /Dinheiro/i.test(n))).toBe(false)
    const foto = await a.copiaDaFoto((await a.bd.fotos.toArray())[0]!)
    expect(JSON.stringify(foto.dados.linhas)).not.toContain('Lanche')
    const b = await aparelho()
    const { copia: c } = b.lerCopia(zip)
    expect(await b.destrancar(c)).toBe(false)
    expect(await b.destrancar(c, '0000')).toBe(false)
    expect(await b.destrancar(c, '4321')).toBe(true)
    await b.restaurar(c, 'juntar', new Map())
    expect(await b.ve('g1')).toMatchObject({ descricao: 'Lanche', valor: -1250 })
    expect(b.fechado('dinheiro')).toBe(false)
  })
  it('backup com senha: sem ela não abre', async () => {
    const a = await aparelho()
    await a.gravar([{ tabela: 'tarefas', id: 't1', campos: { titulo: 'Segredo', estado: 'aberta' } }])
    const z = new Uint8Array(await (await a.comSenha(await a.montarCopia(null), 'uma senha boa')).arrayBuffer())
    expect(Object.keys(unzipSync(z)).sort()).toEqual(['LEIA-ME.txt', 'mesa.cofre'])
    let erro: unknown
    try {
      a.lerCopia(z)
    } catch (e) {
      erro = e
    }
    expect(erro).toBeInstanceOf(a.PrecisaSenha)
    const p = erro as InstanceType<typeof a.PrecisaSenha>
    expect(await p.abrir('errada')).toBeNull()
    expect(a.lerCopia((await p.abrir('uma senha boa'))!).copia.dados.tarefas[0]!.titulo).toBe('Segredo')
  })

  it('o valor que perdeu um conflito de dinheiro também é cifrado quando o PIN nasce', async () => {
    const S = servidor()
    const a = await aparelho()
    await a.gasto('g1', 1000)
    await a.liga()
    await a.volta(S)
    const b = await aparelho()
    await b.liga()
    await b.volta(S)
    await a.gravar([{ tabela: 'linhas', id: 'g1', campos: { v: { valor: 1111 } } }])
    await b.gravar([{ tabela: 'linhas', id: 'g1', campos: { v: { valor: 2222 } } }])
    await a.volta(S)
    await b.volta(S)
    expect((await b.bd.conflitos.toArray()).map(c => c.outro)).toEqual([1111])
    await b.ligar('4321')
    const [c] = await b.bd.conflitos.toArray()
    expect(b.cofre.cifrada(c!.outro)).toBe(true)
    expect(b.cofre.abreCelula('g1', 'valor', c!.outro as never)).toBe(1111)
    expect(JSON.stringify(await b.bd.conflitos.toArray())).not.toMatch(/1111|2222/)
  })
  it('planilha posta no Dinheiro é cifrada como as dele, e abre de novo quando sai', async () => {
    const a = await aparelho()
    await a.gravar([
      { tabela: 'paginas', id: 'p1', campos: { nome: 'Contas da casa', tipo: 'planilha', ordem: 1 } },
      { tabela: 'bases', id: 'p1', campos: { colunas: [{ id: 'x', nome: 'Conta', tipo: 'texto' }] } },
      { tabela: 'linhas', id: 'l1', campos: { base: 'p1', ordem: 1, v: { x: 'Aluguel' } } },
    ])
    await a.fotografar('antes')
    await a.ligar('4321')
    expect((await a.cru('l1'))!.x).toBe('Aluguel')
    const { mover, filhas } = await import('../src/modulos/paginas/arvore')
    const desfaz = await mover('p1', undefined, 'dinheiro')
    await espera()
    expect(a.cofre.cifrada((await a.cru('l1'))!.x)).toBe(true)
    expect(await a.ve('l1')).toEqual({ x: 'Aluguel' })
    // A cópia que já estava no aparelho também fecha
    for (const f of await a.bd.fotos.toArray()) expect(JSON.stringify((await a.copiaDaFoto(f)).dados)).not.toContain('Aluguel')
    // Continua no Painel, onde já estava, e sai da árvore das páginas
    expect(((await a.bd.ajustes.get('painel'))!.v as Record<string, unknown>).p1).toEqual({ fora: false })
    const P = new Map((await a.bd.paginas.toArray()).map(p => [p.id, p]))
    expect(filhas(P as never).get('')?.some(p => p.id === 'p1')).toBeFalsy()
    expect(filhas(P as never, 'dinheiro').get('')!.map(p => p.id)).toEqual(['p1'])
    // Fechado o PIN, nada dela aparece; linha nova entra e é cifrada ao abrir
    a.fechar()
    await espera()
    expect((await a.linhasDe('p1')).map(l => l.v)).toEqual([{}])
    await a.gravar([{ tabela: 'linhas', id: 'l2', campos: { base: 'p1', ordem: 2, v: { x: 'Luz' } } }])
    expect(await a.tentar('4321')).toBe('sim')
    expect(a.cofre.cifrada((await a.cru('l2'))!.x)).toBe(true)
    // O app abre de novo e ainda sabe que ela é protegida
    a.cofre.poeProtegidas([])
    await a.comecarTranca()
    expect(a.cofre.PROTEGIDAS.has('p1')).toBe(true)
    expect(await a.tentar('4321')).toBe('sim')
    await desfaz()
    await espera()
    expect((await a.cru('l1'))!.x).toBe('Aluguel')
    expect((await a.cru('l2'))!.x).toBe('Luz')
  })
  it('planilha tirada do Dinheiro com o PIN fechado abre assim que ele entra', async () => {
    const a = await aparelho()
    await a.gravar([
      { tabela: 'paginas', id: 'p1', campos: { nome: 'Contas', tipo: 'planilha', ordem: 1, modulo: 'dinheiro' } },
      { tabela: 'linhas', id: 'l1', campos: { base: 'p1', ordem: 1, v: { x: 'Aluguel' } } },
    ])
    await a.ligar('4321')
    expect(a.cofre.cifrada((await a.cru('l1'))!.x)).toBe(true)
    a.fechar()
    await espera()
    // Como chega de outro aparelho: só a página muda
    await a.gravar([{ tabela: 'paginas', id: 'p1', campos: { modulo: undefined } }])
    await espera()
    expect(a.cofre.cifrada((await a.cru('l1'))!.x)).toBe(true)
    expect(await a.tentar('4321')).toBe('sim')
    expect((await a.cru('l1'))!.x).toBe('Aluguel')
  })
})

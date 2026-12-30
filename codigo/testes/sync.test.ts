import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { IDBFactory } from 'fake-indexeddb'
import { describe, expect, it, vi } from 'vitest'
import type { Item, SyncAdapter } from '../src/sync/SyncAdapter'

// Nos testes, cada leitura do relógio é mais nova que a anterior: quem escreve depois sempre vence. No mesmo
// milésimo de segundo, o desempate seria pelo nome do aparelho, que é sorteado
const agora = Date.now.bind(Date)
let ultima = 0
Date.now = () => (ultima = Math.max(ultima + 1, agora()))

/** O servidor de mentira segue as mesmas regras de servidor/mesa.sql; o de verdade é testado em testes/telas/sync.cjs */
const servidor = () => {
  const s = { rev: 0, era: 'era1', I: new Map<string, [number, string]>(), A: new Map<string, string>(), antes: null as null | (() => Promise<unknown>), recusas: 0 }
  const A: SyncAdapter = {
    async ler(desde, ate, depois) {
      const alvo = ate || s.rev
      const L = [...s.I].filter(([k, [r]]) => r > desde && r <= alvo && k > depois).sort((a, b) => (a[0] < b[0] ? -1 : 1))
      return { ate: alvo, mais: L.length > 7, era: s.era, itens: L.slice(0, 7).map(([k, [, v]]) => [k, v] as Item) }
    },
    async mandar(rev, L) {
      const f = s.antes
      s.antes = null
      await f?.()
      if (rev !== s.rev) return s.recusas++, null
      s.rev++
      for (const [k, v] of L) s.I.set(k, [s.rev, v])
      return s.rev
    },
    arquivos: async () => new Set(s.A.keys()),
    lerArquivo: async n => s.A.get(n) ?? null,
    mandarArquivo: async (n, t) => void s.A.set(n, t),
    tirarArquivos: async L => L.forEach(n => s.A.delete(n)),
    aparelhos: async () => ({ bytes: 0, L: [] }),
    sair: async () => {},
    apagarTudo: async () => {},
  }
  return { s, A }
}
/** Um aparelho: os mesmos módulos do app, com um banco só dele */
async function aparelho() {
  Dexie.dependencies.indexedDB = new IDBFactory()
  vi.resetModules()
  const [banco, gravar, volta, cifra, modulo, sementes, tranca, copia, cofre, arquivos, relogio] = await Promise.all([
    import('../src/dados/banco'), import('../src/dados/gravar'), import('../src/sync/volta'), import('../src/sync/cifra'), import('../src/modulos/nucleo/modulo'), import('../src/sync/sementes'), import('../src/app/tranca'), import('../src/dados/copia'), import('../src/dados/cofre'), import('../src/dados/arquivos'), import('../src/dados/relogio'),
  ])
  const k = await cifra.chavesDe('segredo-de-teste')
  await banco.bd.open()
  await tranca.comecarTranca()
  return {
    ...gravar, ...modulo, ...sementes, ...copia, ...arquivos, bd: banco.bd, tranca, cofre, relogio, k,
    liga: () => volta.comecarLigacao({ ref: 'x', chave: 'x', seg: 'segredo-de-teste' }),
    volta: (A: SyncAdapter) => volta.darVolta(A, k),
    leva: (A: SyncAdapter) => volta.levarArquivos(A, k, () => {}),
    async tudo() {
      const R: Record<string, unknown> = {}
      await banco.bd.transaction('r', banco.bd.tables, async t => {
        cofre.crua(t)
        for (const n of ['tarefas', 'entrada', 'paginas', 'bases', 'linhas', 'visoes', 'anexos', 'ajustes', 'conflitos', 'pedidos']) for (const o of await banco.bd.table(n).toArray()) R[n + '/' + o.id] = JSON.parse(JSON.stringify(o))
      })
      return R
    },
    conflitos: () => banco.bd.conflitos.toArray(),
  }
}
type Ap = Awaited<ReturnType<typeof aparelho>>
const dois = async () => {
  const S = servidor()
  const a = await aparelho()
  const b = await aparelho()
  await a.liga()
  await b.liga()
  const roda = async () => {
    for (const x of [a, b, a, b]) await x.volta(S.A)
    expect(await a.tudo()).toEqual(await b.tudo())
    expect(await a.bd.fila.count()).toBe(0)
    expect(await b.bd.fila.count()).toBe(0)
  }
  return { ...S, a, b, roda }
}
const par = (id: string, t: string, filhos: unknown[] = []) => ({ id, type: 'paragraph', props: {}, content: t ? [{ type: 'text', text: t, styles: {} }] : [], children: filhos })
const textos = (B: unknown) => (B as { content: { text: string }[] }[]).map(b => b.content.map(c => c.text).join(''))
const pagina = (id: string, blocos: unknown[], x = {}) => ({ tabela: 'paginas' as const, id, campos: { nome: 'P', tipo: 'texto' as const, ordem: 1, blocos, ...x } })

describe('sincronização', () => {
  it('campos diferentes do mesmo item: ficam as duas mudanças', async () => {
    const { a, b, roda } = await dois()
    await a.gravar([{ tabela: 'tarefas', id: 't1', campos: { titulo: 'Ler', estado: 'aberta' } }])
    await roda()
    await a.mudar('tarefas', 't1', { titulo: 'Ler o capítulo' })
    await b.mudar('tarefas', 't1', { vence: '2027-01-04' })
    await roda()
    expect(await a.bd.tarefas.get('t1')).toMatchObject({ titulo: 'Ler o capítulo', vence: '2027-01-04' })
    expect(await a.conflitos()).toHaveLength(0)
  })
  it('mesmo campo: vale o mais novo, e o outro vai para os conflitos uma vez só', async () => {
    const { a, b, roda } = await dois()
    await a.gravar([{ tabela: 'tarefas', id: 't1', campos: { titulo: 'x', estado: 'aberta' } }])
    await roda()
    await a.mudar('tarefas', 't1', { titulo: 'do A' })
    await new Promise(r => setTimeout(r, 3))
    await b.mudar('tarefas', 't1', { titulo: 'do B' })
    await roda()
    expect((await a.bd.tarefas.get('t1'))!.titulo).toBe('do B')
    expect(await b.conflitos()).toMatchObject([{ tipo: 'campo', tabela: 'tarefas', alvo: 't1', campo: 'titulo', ficou: 'do B', outro: 'do A' }])
    await roda()
    expect(await b.conflitos()).toHaveLength(1)
  })
  it('células diferentes da mesma linha, e a mesma mudança feita nos dois lados', async () => {
    const { a, b, roda } = await dois()
    await a.gravar([{ tabela: 'linhas', id: 'l1', campos: { base: 'b1', ordem: 1, v: { x: 1, y: 2, z: 3 } } }])
    await roda()
    await a.gravar([a.celulas('l1', { x: 10, z: undefined })])
    await b.gravar([b.celulas('l1', { y: 20, z: undefined, w: 'n' })])
    await roda()
    expect((await b.bd.linhas.get('l1'))!.v).toEqual({ x: 10, y: 20, w: 'n' })
    expect(await a.conflitos()).toHaveLength(0)
  })
  it('página escrita nos dois lados, com o outro aparelho por último: nenhum texto some', async () => {
    const { a, b, roda } = await dois()
    await a.gravar([pagina('p1', [par('1', 'um'), par('2', 'dois'), par('f', '')])])
    await roda()
    await b.mudar('paginas', 'p1', { blocos: [par('1', 'um'), par('2', 'dois B'), par('n2', 'novo B'), par('f2', '')] })
    await a.mudar('paginas', 'p1', { blocos: [par('1', 'um A'), par('n1', 'novo A'), par('2', 'dois'), par('f', '')] })
    await roda()
    expect(textos((await a.bd.paginas.get('p1'))!.blocos).filter(Boolean)).toEqual(['um A', 'novo A', 'dois B', 'novo B'])
    expect(await a.conflitos()).toHaveLength(0)
  })
  it('página escrita nos dois lados: blocos juntam; o mesmo bloco fica em duas versões', async () => {
    const { a, b, roda } = await dois()
    await a.gravar([pagina('p1', [par('1', 'um'), par('2', 'dois'), par('3', 'três'), par('f', '')])])
    await roda()
    await a.mudar('paginas', 'p1', { blocos: [par('1', 'um A'), par('n1', 'novo A'), par('2', 'dois'), par('3', 'três'), par('f', '')] })
    await b.mudar('paginas', 'p1', { blocos: [par('1', 'um'), par('2', 'dois B'), par('n2', 'novo B'), par('f2', '')] })
    await roda()
    expect(textos((await a.bd.paginas.get('p1'))!.blocos)).toEqual(['um A', 'novo A', 'dois B', 'novo B', ''])
    expect((await a.bd.paginas.get('p1'))!.texto).toContain('novo A')
    expect(await a.conflitos()).toHaveLength(0)
    await a.mudar('paginas', 'p1', { blocos: [par('1', 'um AA'), par('2', 'dois B')] })
    await b.mudar('paginas', 'p1', { blocos: [par('1', 'um BB'), par('2', 'dois B')] })
    await roda()
    expect(textos((await a.bd.paginas.get('p1'))!.blocos).sort()).toEqual(['dois B', 'um AA', 'um BB'])
    expect(await a.conflitos()).toMatchObject([{ tipo: 'trecho', alvo: 'p1' }])
  })
  it('excluir de um lado e mudar do outro: a mudança vence, na lixeira e apagado de vez', async () => {
    const { a, b, roda } = await dois()
    await a.gravar(['t1', 't2', 't3', 't4'].map(id => ({ tabela: 'tarefas' as const, id, campos: { titulo: id, estado: 'aberta' as const } })))
    await roda()
    await a.excluir('tarefas', 't1', 't2')
    await b.mudar('tarefas', 't1', { titulo: 'mexi' })
    await a.gravar([{ tabela: 'tarefas', id: 't3', campos: null }, { tabela: 'tarefas', id: 't4', campos: null }])
    await new Promise(r => setTimeout(r, 3))
    await b.mudar('tarefas', 't3', { titulo: 'mexi também' })
    await roda()
    const T = await a.bd.tarefas.toArray()
    expect(T.map(t => [t.id, t.titulo, !!t.lixo])).toEqual([['t1', 'mexi', false], ['t2', 't2', true], ['t3', 'mexi também', false]])
    expect((await a.conflitos()).filter(c => c.tipo === 'voltou').length).toBeGreaterThan(0)
  })
  it('linha mudada traz a planilha de volta da lixeira', async () => {
    const { a, b, roda } = await dois()
    await a.gravar([{ tabela: 'paginas', id: 'b1', campos: { nome: 'Notas', tipo: 'planilha', ordem: 1 } }, { tabela: 'bases', id: 'b1', campos: { colunas: [{ id: 'c', nome: 'C', tipo: 'texto' }] } }, { tabela: 'linhas', id: 'l1', campos: { base: 'b1', ordem: 1, v: { c: 'a' } } }])
    await roda()
    for (const [x, y] of [[a, b], [b, a]] as [Ap, Ap][]) {
      await x.excluir('paginas', 'b1')
      await y.gravar([y.celulas('l1', { c: 'mudei ' + x.relogio.aparelho() })])
      await roda()
      expect((await a.bd.paginas.get('b1'))!.lixo).toBeUndefined()
    }
  })
  it('alguém manda algo no meio: o envio é recusado, junta e tenta de novo', async () => {
    const { a, b, s, A, roda } = await dois()
    await a.gravar([{ tabela: 'tarefas', id: 't1', campos: { titulo: 'x', estado: 'aberta' } }])
    await roda()
    await a.mudar('tarefas', 't1', { detalhe: 'A' })
    s.antes = async () => {
      await b.mudar('tarefas', 't1', { hora: '10:00' })
      await b.volta(A)
      // E algo muda aqui mesmo, enquanto o envio está no caminho
      await a.mudar('tarefas', 't1', { mat: 'fis' })
    }
    await a.volta(A)
    expect(s.recusas).toBe(1)
    await roda()
    expect(await b.bd.tarefas.get('t1')).toMatchObject({ detalhe: 'A', hora: '10:00', mat: 'fis' })
    expect(await b.conflitos()).toHaveLength(0)
  })
  it('primeira ligação: planilha pronta aberta depois não vence a que foi mudada', async () => {
    const S = servidor()
    const a = await aparelho()
    const b = await aparelho()
    // Como nas versões antigas: as sementes nasciam com a hora do aparelho
    const antiga = (x: Ap) => x.bd.table('bases').toCollection().modify((o: { r: Record<string, string> }) => void (o.r.colunas = x.relogio.marca()))
    await a.garantir('treino')
    await antiga(a)
    const col = (await a.bd.bases.get('m-exercicios'))!.colunas
    await a.gravar([{ tabela: 'bases', id: 'm-exercicios', campos: { colunas: col.map((c, i) => (i ? c : { ...c, nome: 'Movimento' })) } }, { tabela: 'linhas', id: 'm-exercicios-1', campos: { v: { nome: 'Meu exercício' } } }])
    await b.garantir('treino')
    await antiga(b)
    await b.gravar([{ tabela: 'tarefas', id: 'tb', campos: { titulo: 'só do B', estado: 'aberta' } }])
    for (const x of [a, b]) await x.rebaixar(), await x.liga()
    for (const x of [a, b, a, b]) await x.volta(S.A)
    expect(await a.tudo()).toEqual(await b.tudo())
    expect((await b.bd.bases.get('m-exercicios'))!.colunas[0]!.nome).toBe('Movimento')
    expect((await b.bd.linhas.get('m-exercicios-1'))!.v.nome).toBe('Meu exercício')
    expect(await a.bd.tarefas.get('tb')).toBeTruthy()
    expect(await a.conflitos()).toHaveLength(0)
  })
  it('cópia do servidor apagada e criada de novo: ninguém perde nada nem ganha conflito', async () => {
    const { a, b, s, roda } = await dois()
    await a.gravar([{ tabela: 'tarefas', id: 't1', campos: { titulo: 'x', estado: 'aberta' } }])
    await roda()
    s.I.clear()
    s.rev = 0
    s.era = 'era2'
    await b.mudar('tarefas', 't1', { titulo: 'novo' })
    await roda()
    expect((await a.bd.tarefas.get('t1'))!.titulo).toBe('novo')
    expect(await a.conflitos()).toHaveLength(0)
  })
  it('anexos vão e voltam, e somem do servidor quando saem', async () => {
    const { a, b, s, A, roda } = await dois()
    const url = await a.guardarAnexo(new File([new Uint8Array(4000).fill(7)], 'foto.png', { type: 'image/png' }))
    const id = url.slice(6)
    await a.gravar([pagina('p1', [{ id: 'i', type: 'image', props: { url }, children: [] }])])
    await roda()
    await a.leva(A)
    expect(s.A.size).toBe(1)
    expect((await b.leva(A)).vieram).toBe(1)
    expect(await b.bd.arquivos.get(id)).toBeTruthy()
    await a.gravar([{ tabela: 'anexos', id, campos: null }])
    await roda()
    expect(s.A.size).toBe(0)
    expect(await b.bd.arquivos.get(id)).toBeUndefined()
  })
  it.each([7, 21, 99, 1234, 5150])('mudanças sorteadas em três aparelhos: todos terminam iguais (%i)', async sorteio => {
    const S = servidor()
    const X = [await aparelho(), await aparelho(), await aparelho()]
    for (const x of X) await x.liga()
    let semente = sorteio
    const sorte = (n: number) => (semente = (semente * 48271) % 2147483647) % n
    for (let i = 0; i < 260; i++) {
      const x = X[sorte(3)]!
      const id = 'i' + sorte(5)
      const q = sorte(9)
      if (q === 0) await x.volta(S.A)
      else if (q < 3) await x.gravar([{ tabela: 'linhas', id, campos: { base: 'b', ordem: sorte(9), lixo: undefined, v: { ['c' + sorte(3)]: sorte(4) ? i : undefined } } }])
      else if (q < 5) {
        const B = ((await x.bd.paginas.get(id))?.blocos as ReturnType<typeof par>[] | undefined) ?? []
        const N = B.filter(() => sorte(6)).map(b => (sorte(3) ? b : par(b.id, 't' + i, b.children)))
        N.splice(sorte(N.length + 1), 0, par('b' + i, 'novo ' + i, sorte(2) ? [par('f' + i, 'filho')] : []))
        await x.gravar([pagina(id, N, { lixo: undefined })])
      } else if (q === 5) await x.gravar([{ tabela: 'tarefas', id, campos: { titulo: 't' + sorte(3), estado: sorte(2) ? 'feita' : 'aberta', lixo: undefined } }])
      else if (q === 6) (await x.bd.linhas.get(id)) && (await x.excluir('linhas', id))
      else if (q === 7) await x.gravar([{ tabela: sorte(2) ? 'linhas' : 'tarefas', id, campos: null }])
      else await x.gravar([{ tabela: 'ajustes', id: 'aj', campos: { v: { ...((await x.bd.ajustes.get('aj'))?.v as object), ['k' + sorte(4)]: i } } }])
    }
    for (const x of [...X, ...X, ...X]) await x.volta(S.A)
    const [p, q, r] = await Promise.all(X.map(x => x.tudo()))
    expect(q).toEqual(p)
    expect(r).toEqual(p)
    for (const x of X) expect(await x.bd.fila.count()).toBe(0)
    for (const g of await X[0]!.bd.paginas.toArray()) {
      const ids = JSON.stringify(g.blocos).match(/"id":"[^"]+"/g) ?? []
      expect(new Set(ids).size).toBe(ids.length)
    }
  }, 60000)
})

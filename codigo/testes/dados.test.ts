import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { bd } from '../src/dados/banco'
import { ErroCopia, copiaDaFoto, lerCopia, montarCopia, restaurar } from '../src/dados/copia'
import { diasEntre, diaRelativo, hojeISO, somaDias, somaMeses } from '../src/dados/datas'
import { centavosDe, reais } from '../src/dados/dinheiro'
import { criar, excluir, gravar, mudar } from '../src/dados/gravar'
import { limparLixo, noLixo } from '../src/dados/lixeira'
import { concluir } from '../src/modulos/tarefas/acoes'
import { proxima, repeteFalado } from '../src/motor/repete'

beforeEach(async () => {
  for (const t of bd.tables) await t.clear()
})
const bytes = async (b: Blob) => new Uint8Array(await b.arrayBuffer())

describe('datas e dinheiro', () => {
  it('não pula de dia', () => {
    expect(somaDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(somaDias('2028-02-28', 1)).toBe('2028-02-29')
    expect(diasEntre('2026-10-17', '2026-10-19')).toBe(2)
    expect(somaMeses('2027-01-31', 1)).toBe('2027-02-28')
    expect(somaMeses('2027-02-28', 1, 31)).toBe('2027-03-31')
    expect(hojeISO(+new Date(2027, 0, 1, 3, 59))).toBe('2026-12-31')
    expect(hojeISO(+new Date(2027, 0, 1, 4))).toBe('2027-01-01')
    expect(diaRelativo('2027-01-01', '2026-12-30')).toBe('sexta')
  })
  it('lê e mostra reais', () => {
    expect([centavosDe('1.234,56'), centavosDe('32,5'), centavosDe('1500'), centavosDe('12.50'), centavosDe('1.250'), centavosDe('abc')]).toEqual([123456, 3250, 150000, 1250, 125000, null])
    expect(reais(123456)).toBe('R$ 1.234,56')
  })
  it('repete no dia certo', () => {
    expect(proxima({ t: 'semana', d: [1, 4] }, '2026-12-31', '2026-12-31')).toBe('2027-01-04')
    expect(proxima({ t: 'util' }, '2027-01-01', '2027-01-01')).toBe('2027-01-04')
    expect(proxima({ t: 'mes', d: 31 }, '2027-01-31', '2027-01-31')).toBe('2027-02-28')
    expect(proxima({ t: 'mes', d: 5 }, '2026-10-05', '2026-12-30')).toBe('2027-01-05')
    expect(proxima({ t: 'dia' }, '2026-12-01', '2026-12-30')).toBe('2026-12-31')
    expect(repeteFalado({ t: 'semana', d: [4, 1] })).toBe('toda segunda e quinta')
  })
})

describe('gravar', () => {
  it('cria, muda, põe na fila uma vez só e desfaz', async () => {
    await criar('tarefas', { titulo: 'Um', estado: 'aberta' })
    const t = (await bd.tarefas.toArray())[0]!
    const volta = await mudar('tarefas', t.id, { titulo: 'Dois', vence: '2027-01-01' })
    expect(await bd.fila.count()).toBe(1)
    expect((await bd.fila.toArray())[0]!.campos.sort()).toEqual(['estado', 'titulo', 'vence'])
    const depois = (await bd.tarefas.get(t.id))!
    expect(depois.r!.titulo! > t.r!.titulo!).toBe(true)
    expect(depois.r!.estado).toBe(t.r!.estado)
    await volta()
    const v = (await bd.tarefas.get(t.id))!
    expect([v.titulo, 'vence' in v]).toEqual(['Um', false])
  })
  it('desfazer algo que já foi apagado de vez não recria nem dá erro', async () => {
    await criar('tarefas', { titulo: 'Um', estado: 'aberta' })
    const id = (await bd.tarefas.toArray())[0]!.id
    const volta = await excluir('tarefas', id)
    await gravar([{ tabela: 'tarefas', id, campos: null }])
    await volta()
    expect(await bd.tarefas.count()).toBe(0)
  })
  it('dado errado não entra, e nada fica pela metade', async () => {
    await expect(
      gravar([
        { tabela: 'tarefas', id: 'boa', campos: { titulo: 'Boa', estado: 'aberta' } },
        { tabela: 'tarefas', id: 'ruim', campos: { titulo: 'Ruim', estado: 'aberta', vence: '31/12/2026' } },
      ]),
    ).rejects.toThrow()
    expect([await bd.tarefas.count(), await bd.fila.count()]).toEqual([0, 0])
  })
  it('mudança que não muda nada não vai para a fila', async () => {
    await criar('tarefas', { titulo: 'Um', estado: 'aberta' })
    const id = (await bd.tarefas.toArray())[0]!.id
    await bd.fila.clear()
    await mudar('tarefas', id, { titulo: 'Um' })
    expect(await bd.fila.count()).toBe(0)
  })
  it('concluir uma tarefa que se repete cria a próxima; desfazer volta ao que era', async () => {
    await criar('tarefas', { titulo: 'Regar', estado: 'aberta', vence: '2026-12-31', repete: { t: 'semana', d: [1, 4] } })
    const t = (await bd.tarefas.toArray())[0]!
    const volta = await concluir(t, '2026-12-31')
    const L = await bd.tarefas.toArray()
    expect(L.map(x => [x.estado, x.vence]).sort()).toEqual([['aberta', '2027-01-04'], ['feita', '2026-12-31']])
    await volta()
    expect((await bd.tarefas.toArray()).map(x => [x.estado, x.vence, x.repete?.t])).toEqual([['aberta', '2026-12-31', 'semana']])
  })
})

describe('lixeira', () => {
  it('guarda por 30 dias e depois tira de vez', async () => {
    await criar('entrada', { tipo: 'nota', texto: 'oi' })
    const id = (await bd.entrada.toArray())[0]!.id
    await excluir('entrada', id)
    expect((await noLixo()).length).toBe(1)
    expect(await limparLixo(Date.now() + 29 * 864e5)).toBe(0)
    expect(await limparLixo(Date.now() + 31 * 864e5)).toBe(1)
    expect(await bd.entrada.count()).toBe(0)
    expect((await bd.fila.toArray()).map(f => f.op)).toEqual(['tirar'])
  })
})

describe('backup', () => {
  it('vai e volta igual, até em um aparelho vazio', async () => {
    await criar('tarefas', { titulo: 'Comprar; "pão"', estado: 'aberta', vence: '2027-01-02', hora: '08:00' })
    await criar('entrada', { tipo: 'despesa', texto: 'Almoço', centavos: 3250, forma: 'Pix', dia: '2026-12-30' })
    const antes = { t: await bd.tarefas.toArray(), e: await bd.entrada.toArray() }
    const zip = await bytes(await montarCopia(new Uint8Array([1, 2, 3])))
    for (const t of bd.tables) await t.clear()
    const l = lerCopia(zip)
    expect([l.ruins, l.temCaderno]).toEqual([0, true])
    expect(await restaurar(l.copia, 'juntar')).toBe(2)
    const sem = (L: object[]) => L.map(o => ({ ...o, mod: 0, r: 0 }))
    expect(sem(await bd.tarefas.toArray())).toEqual(sem(antes.t))
    expect(sem(await bd.entrada.toArray())).toEqual(sem(antes.e))
  })
  it('juntar fica com o mais novo; trocar deixa só o backup; a foto de antes desfaz', async () => {
    await gravar([{ tabela: 'tarefas', id: 'a', campos: { titulo: 'Velha', estado: 'aberta', vence: '2027-01-01' } }])
    const l = lerCopia(await bytes(await montarCopia()))
    await new Promise(r => setTimeout(r, 3))
    await mudar('tarefas', 'a', { titulo: 'Nova', detalhe: 'x' })
    await gravar([{ tabela: 'tarefas', id: 'b', campos: { titulo: 'Só aqui', estado: 'aberta' } }])
    expect(await restaurar(l.copia, 'juntar')).toBe(0)
    expect((await bd.tarefas.get('a'))!.titulo).toBe('Nova')
    await restaurar(l.copia, 'trocar')
    expect((await bd.tarefas.toArray()).map(t => [t.id, t.titulo, t.detalhe])).toEqual([['a', 'Velha', undefined]])
    const foto = (await bd.fotos.orderBy('quando').last())!
    await restaurar(await copiaDaFoto(foto), 'trocar')
    expect((await bd.tarefas.toArray()).map(t => t.titulo).sort()).toEqual(['Nova', 'Só aqui'])
  })
  it('recusa o que não é backup e pula item estragado', () => {
    const u = (s: string) => new TextEncoder().encode(s)
    expect(() => lerCopia(u('oi'))).toThrow(ErroCopia)
    expect(() => lerCopia(u('{"app":"caderno"}'))).toThrow(ErroCopia)
    expect(() => lerCopia(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0]))).toThrow(ErroCopia)
    const l = lerCopia(u(JSON.stringify({ app: 'mesa', versao: 1, dados: { tarefas: [{ id: 'x' }, { id: 'y', criado: 1, mod: 1, titulo: 'ok', estado: 'aberta' }] } })))
    expect([l.ruins, l.copia.dados.tarefas.length]).toEqual([1, 1])
  })
})

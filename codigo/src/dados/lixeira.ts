import { bd } from './banco'
import { TABELAS, type Entrada, type Tarefa } from './esquema'
import { gravar, type Mudanca } from './gravar'

export const DIAS_LIXO = 30

export type NoLixo = { tabela: 'tarefas'; o: Tarefa } | { tabela: 'entrada'; o: Entrada }

export async function noLixo(): Promise<NoLixo[]> {
  const L = await Promise.all(TABELAS.map(async t => (await bd.table(t).where('lixo').above(0).toArray()).map(o => ({ tabela: t, o }) as NoLixo)))
  return L.flat().sort((a, b) => b.o.lixo! - a.o.lixo!)
}
export const restaurarDoLixo = (x: NoLixo) => gravar([{ tabela: x.tabela, id: x.o.id, campos: { lixo: undefined } } as Mudanca])
export const apagarDeVez = (L: NoLixo[]) => gravar(L.map(x => ({ tabela: x.tabela, id: x.o.id, campos: null }) as Mudanca))

/** Roda ao abrir o app */
export async function limparLixo(agora = Date.now()) {
  const L = (await noLixo()).filter(x => x.o.lixo! < agora - DIAS_LIXO * 864e5)
  if (L.length) await apagarDeVez(L)
  return L.length
}

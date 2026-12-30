import type { Dia } from '../../dados/datas'
import type { Tarefa } from '../../dados/esquema'
import { gravar, type Mudanca } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { proxima } from '../../motor/repete'

/** Conclui; se a tarefa se repete, já deixa a próxima criada. A feita guarda a história e para de repetir */
export function concluir(t: Tarefa, hoje: Dia) {
  const M: Mudanca[] = [{ tabela: 'tarefas', id: t.id, campos: { estado: 'feita', feitaEm: Date.now(), repete: undefined } }]
  if (t.repete) {
    const { titulo, detalhe, hora, repete, mat, meta } = t
    M.push({ tabela: 'tarefas', id: novoId(), campos: { titulo, detalhe, hora, repete, mat, meta, estado: 'aberta', vence: proxima(repete!, t.vence ?? hoje, hoje) } })
  }
  return gravar(M)
}
export const reabrir = (t: Tarefa) => gravar([{ tabela: 'tarefas', id: t.id, campos: { estado: 'aberta', feitaEm: undefined } }])

export const ordem = (a: Tarefa, b: Tarefa) =>
  (a.vence ?? '9') < (b.vence ?? '9') ? -1 : (a.vence ?? '9') > (b.vence ?? '9') ? 1 : (a.hora ?? '99').localeCompare(b.hora ?? '99') || a.criado - b.criado

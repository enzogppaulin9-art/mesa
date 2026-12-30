import { bd } from './banco'
import { ESQUEMAS, type Registro, type Tabela } from './esquema'
import { marca, novoId } from './relogio'

/* A única porta de escrita do app. Confere os dados, grava, marca o relógio de cada campo mudado
   e põe na fila de envio, tudo em uma transação: ou entra inteiro, ou não entra nada. */

type Campos<T extends Tabela> = Partial<Omit<Registro[T], 'id' | 'mod' | 'r'>>
/** campos: undefined apaga o campo; null no lugar dos campos tira o registro de vez */
export type Mudanca = { [T in Tabela]: { tabela: T; id: string; campos: Campos<T> | null } }[Tabela]
export type Desfazer = () => Promise<unknown>

const igual = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

export async function gravar(M: Mudanca[], desfazendo = false): Promise<Desfazer> {
  const volta: Mudanca[] = []
  const tabelas = [...new Set(M.map(m => m.tabela))]
  await bd.transaction('rw', [...tabelas.map(t => bd.table(t)), bd.fila], async () => {
    const agora = Date.now()
    for (const { tabela, id, campos } of M) {
      const t = bd.table(tabela)
      const velho = (await t.get(id)) as Record<string, unknown> | undefined
      if (campos === null) {
        if (!velho) continue
        await t.delete(id)
        await enfileirar(tabela, id, 'tirar', [])
        const { id: _, mod: __, r: ___, ...resto } = velho
        volta.push({ tabela, id, campos: resto } as Mudanca)
        continue
      }
      // Desfazer uma mudança em algo que já foi apagado de vez: não há o que desfazer
      if (!velho && desfazendo && !('criado' in campos)) continue
      const K = Object.keys(campos).filter(k => !velho || !igual(velho[k], (campos as Record<string, unknown>)[k]))
      if (velho && !K.length) continue
      const r = { ...(velho?.r as Record<string, string> | undefined) }
      const agoraMarca = marca(agora)
      for (const k of K) r[k] = agoraMarca
      const novo: Record<string, unknown> = { criado: agora, ...velho, ...campos, id, mod: agora, r }
      for (const k of Object.keys(novo)) if (novo[k] === undefined) delete novo[k]
      await t.put(ESQUEMAS[tabela].parse(novo))
      await enfileirar(tabela, id, 'por', K)
      volta.push({ tabela, id, campos: velho ? Object.fromEntries(K.map(k => [k, velho[k]])) : null } as Mudanca)
    }
  })
  if (M.length) protege()
  return () => gravar([...volta].reverse(), true)
}

async function enfileirar(tabela: Tabela, id: string, op: 'por' | 'tirar', campos: string[]) {
  const antes = await bd.fila.where('[tabela+id]').equals([tabela, id]).first()
  if (antes) await bd.fila.delete(antes.n)
  await bd.fila.add({ tabela, id, op, campos: op === 'tirar' ? [] : [...new Set([...(antes?.campos ?? []), ...campos])], em: Date.now() })
}

export const criar = <T extends Tabela>(tabela: T, campos: Campos<T>) => gravar([{ tabela, id: novoId(), campos } as unknown as Mudanca])
export const mudar = <T extends Tabela>(tabela: T, id: string, campos: Campos<T>) => gravar([{ tabela, id, campos } as unknown as Mudanca])
export const excluir = (tabela: Tabela, ...ids: string[]) =>
  gravar(ids.map(id => ({ tabela, id, campos: { lixo: Date.now() } }) as Mudanca))

// Pede ao navegador para não apagar estes dados quando faltar espaço
let pediu = false
function protege() {
  if (pediu || typeof navigator === 'undefined') return
  pediu = true
  navigator.storage?.persist?.().catch(() => {})
}

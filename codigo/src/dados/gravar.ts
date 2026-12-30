import { bd } from './banco'
import { ESQUEMAS, type Linha, type Registro, type Tabela, type Valor } from './esquema'
import { marca, novoId } from './relogio'

/* A única porta de escrita do app. Confere os dados, grava, marca o relógio de cada campo mudado
   e põe na fila de envio, tudo em uma transação: ou entra inteiro, ou não entra nada. */

type Campos<T extends Tabela> = T extends 'linhas'
  ? Partial<Omit<Linha, 'id' | 'mod' | 'r' | 'v'>> & { v?: Record<string, Valor | undefined> }
  : Partial<Omit<Registro[T], 'id' | 'mod' | 'r'>>
/** campos: undefined apaga o campo; null no lugar dos campos tira o registro de vez.
    Em linhas de planilha, `v` traz só as células mudadas, e undefined esvazia a célula */
export type Mudanca = { [T in Tabela]: { tabela: T; id: string; campos: Campos<T> | null } }[Tabela]
export type Desfazer = () => Promise<unknown>
type Solto = Record<string, unknown>

const igual = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

/** Avisa quem mantém dados na memória (as planilhas abertas) depois que tudo foi gravado */
export type Aviso = { tabela: Tabela; id: string; novo: unknown }[]
const ouvintes = new Set<(a: Aviso) => unknown>()
export const aoGravar = (f: (a: Aviso) => unknown) => {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}

export async function gravar(M: Mudanca[], desfazendo = false): Promise<Desfazer> {
  const volta: Mudanca[] = []
  const avisos: Aviso = []
  const tabelas = [...new Set(M.map(m => m.tabela))]
  if (M.length)
    await bd.transaction('rw', [...tabelas.map(t => bd.table(t)), bd.fila], async () => {
      const agora = Date.now()
      const agoraMarca = marca(agora)
      for (const tabela of tabelas) {
        const t = bd.table(tabela)
        const daqui = M.filter(m => m.tabela === tabela)
        const ids = [...new Set(daqui.map(m => m.id))]
        const vivos = new Map<string, Solto | undefined>((await t.bulkGet(ids)).map((o, i) => [ids[i]!, o]))
        const tocados = new Map<string, { op: 'por' | 'tirar'; campos: Set<string> }>()
        for (const { id, campos } of daqui) {
          const velho = vivos.get(id)
          if (campos === null) {
            if (!velho) continue
            vivos.set(id, undefined)
            tocados.set(id, { op: 'tirar', campos: new Set() })
            const { id: _, mod: __, r: ___, ...resto } = velho
            volta.push({ tabela, id, campos: resto } as Mudanca)
            continue
          }
          const c = { ...campos } as Solto
          // Desfazer uma mudança em algo que já foi apagado de vez: não há o que desfazer
          if (!velho && desfazendo && !('criado' in c)) continue
          const antes: Solto = {}
          const K: string[] = []
          if (tabela === 'linhas' && c.v) {
            const v = { ...(velho?.v as Solto | undefined) }
            const voltaV: Solto = {}
            for (const [k, x] of Object.entries(c.v as Solto)) {
              if (igual(v[k], x)) continue
              voltaV[k] = v[k]
              if (x === undefined) delete v[k]
              else v[k] = x
              K.push('v.' + k)
            }
            if (K.length) antes.v = voltaV
            c.v = v
          }
          for (const k of Object.keys(c)) {
            if ((k === 'v' && tabela === 'linhas') || (velho && igual(velho[k], c[k]))) continue
            K.push(k)
            antes[k] = velho?.[k]
          }
          if (velho && !K.length) continue
          // Linha nova: uma marca só vale para todas as células, para a planilha não dobrar de tamanho
          const r = { ...(velho?.r as Record<string, string> | undefined) }
          if (!velho && tabela === 'linhas') r['*'] = agoraMarca
          else for (const k of K) r[k] = agoraMarca
          const novo: Solto = { criado: agora, ...velho, ...c, id, mod: agora, r }
          for (const k of Object.keys(novo)) if (novo[k] === undefined) delete novo[k]
          vivos.set(id, ESQUEMAS[tabela].parse(novo))
          const ja = tocados.get(id)
          tocados.set(id, { op: 'por', campos: new Set([...(ja?.op === 'por' ? ja.campos : []), ...K]) })
          volta.push({ tabela, id, campos: velho ? antes : null } as Mudanca)
        }
        const L = [...tocados.keys()]
        if (!L.length) continue
        await t.bulkPut(L.map(id => vivos.get(id)).filter(o => o !== undefined))
        await t.bulkDelete(L.filter(id => !vivos.get(id)))
        // Cada registro ocupa um lugar só na fila, com a soma dos campos mudados
        const naFila = new Map((await bd.fila.where('[tabela+id]').anyOf(L.map(id => [tabela, id])).toArray()).map(f => [f.id, f]))
        await bd.fila.bulkDelete([...naFila.values()].map(f => f.n))
        await bd.fila.bulkAdd(
          L.map(id => {
            const { op, campos } = tocados.get(id)!
            return { tabela, id, op, campos: op === 'tirar' ? [] : [...new Set([...(naFila.get(id)?.campos ?? []), ...campos])], em: agora }
          }),
        )
        for (const id of L) avisos.push({ tabela, id, novo: vivos.get(id) })
      }
    })
  if (avisos.length) {
    ouvintes.forEach(f => f(avisos))
    protege()
  }
  return () => gravar([...volta].reverse(), true)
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

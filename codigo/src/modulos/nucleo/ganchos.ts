import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { bd } from '../../dados/banco'
import type { Linha, Modulo, Opcao, Valor } from '../../dados/esquema'
import { useHoje } from '../../app/aparelho'
import { useFechado } from '../../app/tranca'
import { useMotor } from '../../dados/useMotor'
import { carregarLinhas, folha, reunir, useBases, usePaginas, useVersao } from '../../dados/vivo'
import { Motor, type Planilha } from '../../motor/base'
import { garantir } from './modulo'
import { SEMENTES } from './sementes'

/** true quando as planilhas do módulo existem e as linhas pedidas já estão na memória */
export function useModulo(m: Modulo): boolean {
  const [ok, poe] = useState(false)
  useEffect(() => {
    garantir(m).then(() => poe(true), console.error)
  }, [m])
  return ok
}
const conta = (x: unknown) => typeof x === 'string' && x.startsWith('=')
const semConta = new WeakMap<Linha[], boolean>()
/** Célula escrita como conta ("=10+5") já vem com o resultado */
function resolver(motor: () => Motor, base: string, L: Linha[]): Linha[] {
  let limpa = semConta.get(L)
  if (limpa === undefined) semConta.set(L, (limpa = !L.some(l => Object.values(l.v).some(conta))))
  if (limpa) return L
  return L.map((l, i) => {
    if (!Object.values(l.v).some(conta)) return l
    const v = Object.entries(l.v).flatMap(([k, x]): [string, Valor][] => {
      if (!conta(x)) return [[k, x]]
      const r = motor().valor(base, i, k)
      const c = motor().coluna(base, k)
      return typeof r === 'number' ? [[k, c?.tipo === 'moeda' ? Math.round(r * 100) : r]] : typeof r === 'string' ? [[k, r]] : []
    })
    return { ...l, v: Object.fromEntries(v) }
  })
}
/** As linhas de uma planilha; null enquanto chegam ou quando a planilha ainda não existe */
export function useLinhas(base: string): Linha[] | null {
  const a = useMotor(base)
  return useMemo(() => (a && folha(base)?.tudo ? resolver(() => a.motor, base, a.p.linhas) : null), [a, base])
}

/** Várias planilhas de uma vez. A que ainda não existe conta como vazia: olhar para um módulo não o cria */
export interface Folhas {
  L: (base: string) => Linha[]
  M: (base: string) => { motor: Motor; p: Planilha } | null
}
export function useFolhas(ids: string[]): Folhas | null {
  const hoje = useHoje()
  const P = usePaginas()
  const B = useBases()
  const v = useVersao()
  const chave = [...new Set(ids)].sort().join(' ')
  const r = useMemo(() => {
    if (!P || !B) return null
    const todas = new Map<string, Planilha>()
    const faltam = new Set<string>()
    for (const id of chave.split(' ').filter(Boolean)) {
      const x = reunir(id, P, B)
      x.P.forEach((p, k) => todas.set(k, p))
      x.faltam.forEach(b => faltam.add(b))
    }
    return { todas, faltam: [...faltam].join(' ') }
  }, [chave, P, B, v])
  const faltam = r?.faltam
  useEffect(() => {
    if (faltam) for (const b of faltam.split(' ')) carregarLinhas(b)
  }, [faltam])
  return useMemo(() => {
    if (!r || [...r.todas.keys()].some(b => !folha(b)?.tudo)) return null
    let motor: Motor | undefined
    const m = () => (motor ??= new Motor(r.todas, hoje))
    const prontas = new Map<string, Linha[]>()
    return {
      L: b => {
        const p = r.todas.get(b)
        if (!p) return []
        if (!prontas.has(b)) prontas.set(b, resolver(m, b, p.linhas))
        return prontas.get(b)!
      },
      M: b => (r.todas.has(b) ? { motor: m(), p: r.todas.get(b)! } : null),
    }
  }, [r, hoje])
}
/** As opções de uma coluna de escolha, com o que a pessoa acrescentou na planilha */
export const useOpcoes = (base: string, col: string): Opcao[] => {
  const b = useBases()?.get(base)
  return useMemo(() => (b?.colunas ?? SEMENTES.find(s => s.id === base)!.colunas).find(c => c.id === col)?.opcoes ?? [], [b, base, col])
}
/** Ajuste que vai no backup. undefined enquanto lê */
export function useAjuste<T>(id: string, padrao: T): T | undefined {
  return useLiveQuery(async () => ((await bd.ajustes.get(id))?.v as T | undefined) ?? padrao, [id])
}

/** Metas que ainda recebem tarefas e hábitos. A escolhida entra mesmo se já acabou */
export function useMetasAtivas(escolhida?: string) {
  const L = useLinhas('m-metas')
  const semDinheiro = useFechado('dinheiro')
  return useMemo(
    () =>
      (L ?? [])
        .filter(l => l.v.nome && (l.id === escolhida || ((!l.v.estado || l.v.estado === 'ativa') && !(semDinheiro && (l.v.medida === 'sobra' || l.v.medida === 'gasto')))))
        .map(l => ({ id: l.id, nome: String(l.v.nome) })),
    [L, escolhida, semDinheiro],
  )
}

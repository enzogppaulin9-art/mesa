import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { bd } from '../../dados/banco'
import type { Linha, Modulo, Opcao, Valor } from '../../dados/esquema'
import { useMotor } from '../../dados/useMotor'
import { folha, useBases } from '../../dados/vivo'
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
/** As linhas de uma planilha; null enquanto chegam ou quando a planilha ainda não existe.
    Célula escrita como conta ("=10+5") já vem com o resultado */
export function useLinhas(base: string): Linha[] | null {
  const a = useMotor(base)
  return useMemo(() => {
    if (!a || !folha(base)?.tudo) return null
    const conta = (x: unknown) => typeof x === 'string' && x.startsWith('=')
    return a.p.linhas.map((l, i) => {
      if (!Object.values(l.v).some(conta)) return l
      const v = Object.entries(l.v).flatMap(([k, x]): [string, Valor][] => {
        if (!conta(x)) return [[k, x]]
        const r = a.motor.valor(base, i, k)
        const c = a.motor.coluna(base, k)
        return typeof r === 'number' ? [[k, c?.tipo === 'moeda' ? Math.round(r * 100) : r]] : typeof r === 'string' ? [[k, r]] : []
      })
      return { ...l, v: Object.fromEntries(v) }
    })
  }, [a, base])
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

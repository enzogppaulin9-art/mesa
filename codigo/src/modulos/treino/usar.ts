import { useEffect, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useHoje } from '../../app/aparelho'
import { leConf } from '../../dados/banco'
import type { Linha } from '../../dados/esquema'
import { useAjuste, useLinhas } from '../nucleo/ganchos'
import { planejar, serie, type AjusteTreino, type Serie } from './plano'

/** Treino em andamento, só neste aparelho: volta de onde parou mesmo se o app fechar */
export interface Agora {
  id: string
  ini: number
  /** Aquecimentos já feitos */
  aq: string[]
  i: number
  descanso?: { ate: number; total: number }
}
export const useAgora = () => useLiveQuery(async () => (await leConf<Agora | null>('treino-agora')) ?? null, [])

const PADRAO: AjusteTreino = {}
/** Os treinos e o ajuste da semana; vai planejando os próximos dias. null enquanto não há o que mostrar */
export function useTreinos(): { T: Linha[]; aj: AjusteTreino } | null {
  const hoje = useHoje()
  const T = useLinhas('m-treinos')
  const aj = useAjuste('treino', PADRAO)
  const semana = aj?.semana
  const ha = !!T
  useEffect(() => {
    if (ha && semana) planejar(semana, hoje).catch(console.error)
  }, [ha, semana, hoje])
  return T && aj ? { T, aj } : null
}
export function useSeries(): Serie[] | null {
  const L = useLinhas('m-series')
  return useMemo(() => L && L.map(serie), [L])
}

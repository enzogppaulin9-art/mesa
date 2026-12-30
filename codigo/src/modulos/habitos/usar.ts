import { useMemo } from 'react'
import { useHoje } from '../../app/aparelho'
import type { Linha } from '../../dados/esquema'
import { useCaderno } from '../../elo/caderno'
import { useFolhas } from '../nucleo/ganchos'
import { basesDosHabitos, feitosDe, folga, habito, type Feitos, type Folga, type Habito } from './contas'

export interface TudoHabitos {
  H: Habito[]
  G: Folga[]
  R: Map<string, Feitos>
  /** As marcas à mão, como estão na planilha */
  marcas: Linha[]
}
/** null só enquanto lê. Quem nunca criou um hábito recebe a lista vazia */
export function useHabitos(): TudoHabitos | null {
  const hoje = useHoje()
  const estudo = useCaderno()?.estudo
  const a = useFolhas(['m-habitos'])
  const H = useMemo(() => a && a.L('m-habitos').filter(l => l.v.nome).map(habito), [a])
  const b = useFolhas(H?.length ? basesDosHabitos(H) : [])
  return useMemo(() => {
    if (!H || !b) return null
    return { H, G: b.L('m-folgas').map(folga), R: feitosDe(H, b.L, estudo), marcas: b.L('m-marcas') }
  }, [H, b, estudo, hoje])
}

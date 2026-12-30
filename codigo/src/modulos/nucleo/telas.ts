import { CalendarHeart, Dumbbell, Music, Timer, Wallet, type LucideIcon } from 'lucide-react'
import { MODULOS, type Modulo } from '../../dados/esquema'
import { useAjuste } from './ganchos'

export const NOMES_MODULO: Record<Modulo, string> = { treino: 'Treino', musicas: 'Músicas', dinheiro: 'Dinheiro', foco: 'Foco', atendimentos: 'Atendimentos' }
export const ICONE_MODULO: Record<Modulo, LucideIcon> = { treino: Dumbbell, musicas: Music, dinheiro: Wallet, foco: Timer, atendimentos: CalendarHeart }
/** Os módulos que aparecem no menu. Atendimentos só depois de ligado em Ajustes */
export function useModulos(): Modulo[] {
  const at = useAjuste('atendimentos', { ligado: false })
  return MODULOS.filter(m => m !== 'atendimentos' || at?.ligado)
}

import { CalendarCheck2, CalendarHeart, Dumbbell, Flag, MessageCircleHeart, Music, Repeat2, Timer, Wallet, type LucideIcon } from 'lucide-react'
import { MODULOS, type Modulo } from '../../dados/esquema'
import { useAjuste } from './ganchos'

export const NOMES_MODULO: Record<Modulo, string> = { treino: 'Treino', musicas: 'Músicas', dinheiro: 'Dinheiro', foco: 'Foco', habitos: 'Hábitos', metas: 'Metas', semana: 'Semana', atendimentos: 'Atendimentos', psicologa: 'Psicóloga' }
export const ICONE_MODULO: Record<Modulo, LucideIcon> = { treino: Dumbbell, musicas: Music, dinheiro: Wallet, foco: Timer, habitos: Repeat2, metas: Flag, semana: CalendarCheck2, atendimentos: CalendarHeart, psicologa: MessageCircleHeart }
export { COM_PLANILHAS } from './sementes'
/** Estes quatro têm um quadro no Painel, e a tela deles se abre por lá */
export const DO_PAINEL: Modulo[] = ['treino', 'musicas', 'dinheiro', 'psicologa']
/** Os módulos que aparecem no menu. Atendimentos só depois de ligado em Ajustes */
export function useModulos(): Modulo[] {
  const at = useAjuste('atendimentos', { ligado: false })
  return MODULOS.filter(m => m !== 'atendimentos' || at?.ligado)
}

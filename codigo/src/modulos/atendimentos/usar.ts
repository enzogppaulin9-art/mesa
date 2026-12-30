import { useMemo } from 'react'
import { useFechado } from '../../app/tranca'
import type { Linha } from '../../dados/esquema'
import { useAjuste, useLinhas } from '../nucleo/ganchos'
import { numeroDe, textoDe } from '../nucleo/modulo'
import { listaDe } from './agenda'

export interface Marcado {
  id: string
  data: string
  hora: string
  nome: string
  servicos: string
  /** Duração em minutos, quando foi anotada */
  min?: number
}
const NADA: Marcado[] = []
/** Horários marcados de hoje em diante, para a tela Hoje. Vazio com o módulo desligado ou trancado */
export function useMarcados(hoje: string): Marcado[] {
  const ligado = useAjuste('atendimentos', { ligado: false })?.ligado
  const fechada = useFechado('atendimentos')
  const A = useLinhas('m-atendimentos')
  const C = useLinhas('m-clientes')
  const S = useLinhas('m-servicos')
  return useMemo(() => {
    if (!ligado || fechada || !A) return NADA
    const nome = (L: Linha[] | null, id: string | undefined) => textoDe(L?.find(x => x.id === id)?.v.nome)
    return A.filter(l => (textoDe(l.v.estado) || 'marcado') === 'marcado' && textoDe(l.v.data) >= hoje)
      .map(l => ({ id: l.id, data: textoDe(l.v.data), hora: textoDe(l.v.hora), min: numeroDe(l.v.min), nome: nome(C, listaDe(l.v.cliente)[0]) || 'Atendimento', servicos: listaDe(l.v.servicos).map(s => nome(S, s)).filter(Boolean).join(', ') }))
      .sort((a, b) => (a.hora < b.hora ? -1 : 1))
  }, [ligado, fechada, A, C, S, hoje])
}

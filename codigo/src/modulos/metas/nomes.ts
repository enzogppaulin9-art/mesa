import type { Fase } from './medidas'

export const NOME_FASE: Partial<Record<Fase, string>> = { feita: 'Concluída', guardada: 'Arquivada', futura: 'Ainda não começou', chegou: 'Chegou lá', batida: 'Já bateu', estourou: 'Passou do limite', passou: 'Prazo passou', parada: 'Parada' }

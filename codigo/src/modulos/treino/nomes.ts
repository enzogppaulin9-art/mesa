import { FOCO, NOME, type Tipo } from './plano'

export const nomeCheio = (t: Tipo) => (FOCO[t] ? `${NOME[t]}, ${FOCO[t].toLowerCase()}` : NOME[t])

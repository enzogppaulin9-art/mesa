import { dataCurta, segunda, somaDias, type Dia } from '../../dados/datas'

export const nomeDaVez = (seg: Dia, hoje: Dia) => (seg === segunda(hoje) ? 'esta semana' : seg === somaDias(segunda(hoje), -7) ? 'a semana passada' : `a semana de ${dataCurta(seg)}`)

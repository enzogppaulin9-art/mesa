import { dataDe, diaDaSemana, somaDias, somaMeses, type Dia } from '../dados/datas'
import type { Repete } from '../dados/esquema'

export const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const util = (d: number) => d > 0 && d < 6

/** O próximo dia depois de `iso`. Se a tarefa estava atrasada, o próximo dia depois de hoje */
export function proxima(r: Repete, iso: Dia, hoje: Dia): Dia {
  const de = iso > hoje ? iso : hoje
  if (r.t === 'mes') {
    let d = somaMeses(iso, 1, r.d)
    while (d <= hoje) d = somaMeses(d, 1, r.d)
    return d
  }
  let d = somaDias(de, 1)
  while (!cabe(r, d)) d = somaDias(d, 1)
  return d
}
/** O primeiro dia que serve, contando o próprio */
export function primeira(r: Repete, iso: Dia): Dia {
  if (r.t === 'mes') {
    const d = somaMeses(iso, 0, r.d)
    return d >= iso ? d : somaMeses(iso, 1, r.d)
  }
  let d = iso
  while (!cabe(r, d)) d = somaDias(d, 1)
  return d
}
const cabe = (r: Repete, d: Dia) => {
  const s = diaDaSemana(d)
  return r.t === 'dia' || (r.t === 'util' && util(s)) || (r.t === 'semana' && r.d.includes(s)) || (r.t === 'mes' && dataDe(d).getDate() === r.d)
}
export function repeteFalado(r: Repete): string {
  if (r.t === 'dia') return 'todo dia'
  if (r.t === 'util') return 'dias úteis'
  if (r.t === 'mes') return `todo dia ${r.d}`
  const L = [...r.d].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(d => SEMANA[d]!)
  const um = L[0] === 'sábado' || L[0] === 'domingo' ? 'todo' : 'toda'
  return `${um} ${L.length > 1 ? L.slice(0, -1).join(', ') + ' e ' + L.at(-1) : L[0]}`
}

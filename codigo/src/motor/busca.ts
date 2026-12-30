import { plano } from './texto'

/* Busca no aparelho: todas as palavras precisam aparecer, em qualquer ordem e sem ligar para acento.
   O título pesa mais que o texto, e começo de palavra pesa mais que meio. */
export interface Achavel {
  id: string
  titulo: string
  texto?: string
}
export interface Indice<T extends Achavel> {
  o: T
  t: string
  x: string
}
export const indexar = <T extends Achavel>(L: T[]): Indice<T>[] => L.map(o => ({ o, t: ' ' + plano(o.titulo), x: ' ' + plano(o.texto ?? '') }))

export interface Achado<T> {
  o: T
  pontos: number
  trecho?: string
}
export function achar<T extends Achavel>(q: string, I: Indice<T>[], max = 30): Achado<T>[] {
  const P = plano(q).split(/\s+/).filter(Boolean)
  if (!P.length) return []
  const R: Achado<T>[] = []
  busca: for (const i of I) {
    let pontos = 0
    let onde = -1
    for (const p of P) {
      if (i.t.includes(' ' + p)) pontos += 12
      else if (i.t.includes(p)) pontos += 7
      else {
        const k = i.x.indexOf(p)
        if (k < 0) continue busca
        pontos += i.x[k - 1] === ' ' ? 2 : 1
        if (onde < 0) onde = k
      }
    }
    if (i.t.startsWith(' ' + P.join(' '))) pontos += 8
    const texto = i.o.texto ?? ''
    // O índice tem um espaço na frente, por isso o -1
    R.push({ o: i.o, pontos, trecho: onde > 0 ? (onde > 30 ? '…' : '') + texto.slice(Math.max(0, onde - 31), onde + 90) : undefined })
  }
  return R.sort((a, b) => b.pontos - a.pontos).slice(0, max)
}

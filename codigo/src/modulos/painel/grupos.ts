import type { Base } from '../../dados/esquema'
import type { Ficha } from '../../dados/vivo'
import { filhas, nomeDe, type Todas } from '../paginas/arvore'

/* O que vai em cada quadro do Painel. Uma pasta de trabalho importada é uma página com várias planilhas dentro:
   ela vira um quadro só, com uma aba para cada planilha */
export interface Grupo {
  id: string
  nome: string
  abas: Ficha[]
}
/** Guardado em ajustes.painel, por quadro. Vale nos outros aparelhos: o tamanho é relativo, e cada tela tem o dela */
export interface DoQuadro {
  fora?: boolean
  ordem?: number
  alt?: 'baixo' | 'medio' | 'alto'
  letra?: 'menor' | 'normal' | 'maior'
}
export type AjustePainel = Record<string, DoQuadro>

export function grupos(P: Todas, B: Map<string, Base>, aj: AjustePainel): Grupo[] {
  const F = filhas(P)
  const G = new Map<string, Grupo>()
  const vistas = new Set<string>()
  const anda = (k: string) => {
    for (const p of F.get(k) ?? []) {
      if (vistas.has(p.id)) continue
      vistas.add(p.id)
      if (p.tipo === 'planilha' && B.has(p.id)) {
        const g = G.get(k)
        if (g && k) g.abas.push(p)
        else G.set(k || p.id, { id: k || p.id, nome: nomeDe(k ? P.get(k) : p), abas: [p] })
      }
      anda(p.id)
    }
  }
  anda('')
  const L = [...G.values()]
  const o = (g: Grupo, i: number) => aj[g.id]?.ordem ?? 1000 + i
  return L.map((g, i) => ({ g, o: o(g, i) })).sort((a, b) => a.o - b.o).map(x => x.g)
}

/** A aba que abre primeiro: a que tem as linhas do dia, ou a primeira */
export const abaInicial = (g: Grupo, B: Map<string, Base>) => (g.abas.find(p => B.get(p.id)?.hoje) ?? g.abas[0]!).id

const ALTURA = { baixo: 0.62, medio: 1, alto: 1.7 }
const LETRA = { menor: 0.82, normal: 1, maior: 1.28 }
/** No celular a planilha inteira encolhe na mesma proporção, para caber mais coluna e mais linha */
export function medidas(q: DoQuadro | undefined, tela: 'celular' | 'larga'): { alt: number; zoom: number } {
  const [alt, zoom] = tela === 'celular' ? [250, 0.66] : [340, 0.84]
  return { alt: Math.round(alt * ALTURA[q?.alt ?? 'medio']), zoom: Math.round(zoom * LETRA[q?.letra ?? 'normal'] * 100) / 100 }
}

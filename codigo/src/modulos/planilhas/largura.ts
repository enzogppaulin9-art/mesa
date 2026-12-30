import type { Coluna } from '../../dados/esquema'

export const largura = (c: Coluna) => c.larg ?? ({ texto: 220, numero: 110, moeda: 130, data: 130, caixa: 90, escolha: 150, varias: 190, link: 190, relacao: 190, formula: 150, resumo: 150 } as const)[c.tipo]

/** Largura que basta para o conteúdo, até a largura normal da coluna */
export const justa = (c: Coluna, T: string[]) => {
  const letras = Math.max(0, ...T.map(t => t.length)) * 8.6 + (c.tipo === 'escolha' || c.tipo === 'varias' ? 66 : 26)
  return Math.round(Math.min(largura(c), Math.max(c.tipo === 'data' ? 116 : 64, letras, c.nome.length * 8.6 + 26)))
}
/** No quadro do Painel, a coluna de texto com mais conteúdo fica com o espaço que sobrar */
export const queCresce = (C: Coluna[], T: Map<string, number>) =>
  C.reduce<string | undefined>((m, c) => ((c.tipo === 'texto' || c.tipo === 'formula') && !c.larg && (!m || T.get(c.id)! > T.get(m)!) ? c.id : m), undefined)
/** Em qual posição está o dia de hoje; sem ele, o próximo que vier; se tudo já passou, o último dia. -1 sem nenhuma data */
export function deHoje(D: string[], hoje: string): number {
  const k = D.indexOf(hoje)
  if (k >= 0) return k
  let melhor = -1
  D.forEach((d, i) => {
    const m = melhor < 0 ? '' : D[melhor]!
    if (d && (d > hoje ? m < hoje || d < m : m < hoje && d > m)) melhor = i
  })
  return melhor
}

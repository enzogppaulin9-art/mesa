import { useSyncExternalStore } from 'react'
import { fazer } from '../../app/avisos'
import { useJa } from '../../app/ja'
import type { Base } from '../../dados/esquema'
import { useAjuste } from '../nucleo/ganchos'
import { poeAjuste } from '../nucleo/modulo'
import { type AjustePainel, type DoQuadro, type Grupo } from './grupos'
import { QuadroPlanilha } from './Planilha'

const larga = matchMedia('(min-width: 768px)')
const useLarga = () =>
  useSyncExternalStore(
    f => {
      larga.addEventListener('change', f)
      return () => larga.removeEventListener('change', f)
    },
    () => larga.matches,
  )
const PADRAO: AjustePainel = {}
/** Tamanho, ordem e o que está à vista em cada quadro. O mesmo no Painel e dentro dos módulos */
export const useAjustePainel = () => useJa(useAjuste('painel', PADRAO), x => fazer(poeAjuste('painel', x)))

/** As planilhas abertas, uma embaixo da outra. `resto` são as que não aparecem, para a ordem nunca empatar */
export function Quadros({ V, resto = [], B, aj, poeAj, some }: { V: Grupo[]; resto?: Grupo[]; B: Map<string, Base>; aj: AjustePainel; poeAj: (a: AjustePainel) => void; some?: boolean }) {
  const tela = useLarga() ? 'larga' : 'celular'
  const muda = (id: string, q: DoQuadro) => poeAj({ ...aj, [id]: q })
  // Troca de lugar com o vizinho que está à vista; todos ganham um número
  const troca = (i: number, d: number) => () => {
    const L = [...V]
    ;[L[i], L[i + d]] = [L[i + d]!, L[i]!]
    poeAj({ ...aj, ...Object.fromEntries([...L, ...resto].map((g, k) => [g.id, { ...aj[g.id], ordem: k }])) })
  }
  return V.map((g, i) => (
    <QuadroPlanilha key={g.id} g={g} B={B} q={aj[g.id]} tela={tela} muda={q => muda(g.id, q)} some={some ? () => muda(g.id, { ...aj[g.id], fora: g.m ? undefined : true }) : undefined} sobe={i ? troca(i, -1) : undefined} desce={i < V.length - 1 ? troca(i, 1) : undefined} />
  ))
}

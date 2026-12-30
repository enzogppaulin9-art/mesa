import { ChevronRight, FileText, Plus, Table2 } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { SoIcone } from '../../ui/ui'
import { abre, caminho, filhas, nomeDe, poeAberta, useAbertas, type Todas } from './arvore'
import { novaAqui } from './Nova'
import type { Ficha } from '../../dados/vivo'

export const IconePagina = ({ p, size = 18 }: { p: Pick<Ficha, 'tipo'>; size?: number }) => (p.tipo === 'planilha' ? <Table2 size={size} aria-hidden className="flex-none text-ink2" /> : <FileText size={size} aria-hidden className="flex-none text-ink2" />)

/** Páginas dentro de páginas. Usada na barra do lado e na tela Páginas */
export function Arvore({ P, atual, alta = false }: { P: Todas; atual?: string; alta?: boolean }) {
  const F = useMemo(() => filhas(P), [P])
  const abertas = useAbertas()
  // Abrir uma página mostra onde ela está
  useEffect(() => {
    if (atual) for (const p of caminho(P, atual)) poeAberta(p.id, true)
  }, [atual])
  const ramo = (pai: string, nivel: number) => {
    const L = F.get(pai)
    if (!L) return null
    return (
      <ul>
        {L.map(p => {
          const tem = F.has(p.id)
          const aberta = tem && abertas.has(p.id)
          return (
            <li key={p.id}>
              <div className={`group flex items-center rounded-xl ${atual === p.id ? (alta ? 'bg-suave' : 'bg-papel') : alta ? 'hover:bg-suave' : 'hover:bg-forte'}`} style={{ paddingLeft: Math.min(nivel, 6) * (alta ? 18 : 13) }}>
                {tem ? (
                  <button type="button" aria-expanded={aberta} aria-label={`${aberta ? 'Recolher' : 'Mostrar'} o que está em ${nomeDe(p)}`} onClick={() => poeAberta(p.id, !aberta)} className={`grid ${alta ? 'size-11' : 'h-10 w-7'} flex-none place-items-center text-ink2 hover:text-ink`}>
                    <ChevronRight size={17} aria-hidden className={`transition-transform ${aberta ? 'rotate-90' : ''}`} />
                  </button>
                ) : (
                  <span className={`${alta ? 'w-11' : 'w-7'} flex-none`} />
                )}
                <a href={'#/' + abre(p.id)} aria-current={atual === p.id ? 'page' : undefined} className={`flex ${alta ? 'min-h-12' : 'min-h-10 text-[15px]'} min-w-0 flex-1 items-center gap-2 pr-2 ${atual === p.id ? 'font-bold text-tinta' : ''}`}>
                  <IconePagina p={p} />
                  <span className="min-w-0 truncate">{nomeDe(p)}</span>
                </a>
                <SoIcone rotulo={`Nova página em ${nomeDe(p)}`} onClick={() => novaAqui(p.id)} className={alta ? '' : 'size-9! opacity-0 group-hover:opacity-100 focus-visible:opacity-100'}>
                  <Plus size={17} aria-hidden />
                </SoIcone>
              </div>
              {aberta && ramo(p.id, nivel + 1)}
            </li>
          )
        })}
      </ul>
    )
  }
  return ramo('', 0)
}

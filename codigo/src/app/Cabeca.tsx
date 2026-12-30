import { Search, Settings } from 'lucide-react'
import type { ReactNode } from 'react'
import { SoIcone } from '../ui/ui'
import { abrirBusca } from './janelas'
import { ir } from './rota'

/** O alto de cada tela. No celular, Buscar e Ajustes ficam sempre aqui; no resto, na barra do lado */
export function Cabeca({ titulo, sobre, children }: { titulo: string; sobre?: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
      <div className="min-w-0 flex-1">
        <h1 className="text-[clamp(27px,3.4vw,38px)] font-extrabold wrap-anywhere">{titulo}</h1>
        {sobre && <p className="mt-1 text-ink2">{sobre}</p>}
      </div>
      <div className="flex items-center gap-1 self-start">
        {children}
        <SoIcone rotulo="Buscar" className="md:hidden" onClick={() => abrirBusca()}>
          <Search size={22} aria-hidden />
        </SoIcone>
        <SoIcone rotulo="Ajustes" className="md:hidden" onClick={() => ir('ajustes')}>
          <Settings size={22} aria-hidden />
        </SoIcone>
      </div>
    </header>
  )
}

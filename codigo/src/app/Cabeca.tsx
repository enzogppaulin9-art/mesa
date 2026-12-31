import { Search, Settings } from 'lucide-react'
import type { ReactNode } from 'react'
import { SoIcone } from '../ui/ui'
import { abrirBusca } from './janelas'
import { ir } from './rota'

/** O alto de cada tela. `curta` cabe em uma linha no celular e deixa espaço para o que vem embaixo. No celular, Buscar e Ajustes ficam sempre aqui; no resto, na barra do lado */
export function Cabeca({ titulo, sobre, curta, children }: { titulo: string; sobre?: string; curta?: boolean; children?: ReactNode }) {
  return (
    <header className={`${curta ? 'mb-2 md:mb-5' : 'mb-5'} sobre-cena flex flex-wrap items-center gap-x-3 gap-y-2`}>
      <div className="min-w-0 flex-1">
        <h1 className={`${curta ? 'text-[clamp(18px,5.6vw,27px)] md:text-[clamp(27px,3.4vw,38px)]' : 'text-[clamp(27px,3.4vw,38px)]'} font-extrabold wrap-anywhere`}>{titulo}</h1>
        {sobre && <p className="mt-1 text-ink2">{sobre}</p>}
      </div>
      <div className={`flex items-center gap-2 ${curta ? 'self-center' : 'self-start'}`}>
        {children}
        <SoIcone rotulo="Buscar" className="vidro text-ink! md:hidden" onClick={() => abrirBusca()}>
          <Search size={20} aria-hidden />
        </SoIcone>
        <SoIcone rotulo="Ajustes" className="vidro text-ink! md:hidden" onClick={() => ir('ajustes')}>
          <Settings size={20} aria-hidden />
        </SoIcone>
      </div>
    </header>
  )
}

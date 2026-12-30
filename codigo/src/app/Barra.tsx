import { useLiveQuery } from 'dexie-react-hooks'
import { CalendarCheck, Files, GraduationCap, Inbox, LayoutGrid, PanelsTopLeft, Plus, Search, Settings, Star, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { bd } from '../dados/banco'
import { revisoes, useCaderno } from '../elo/caderno'
import { Ponto, SoIcone } from '../ui/ui'
import { usePaginas } from '../dados/vivo'
import { abre, naOrdem, nomeDe } from '../modulos/paginas/arvore'
import { Arvore } from '../modulos/paginas/Arvore'
import { useHoje } from './aparelho'
import { ICONE_MODULO, NOMES_MODULO, useModulos } from '../modulos/nucleo/telas'
import { abrirBusca, abrirCaptura, abrirNova } from './janelas'
import type { Tela } from './rota'

const ABAS: [Tela, string, typeof Inbox][] = [
  ['hoje', 'Hoje', CalendarCheck],
  ['painel', 'Painel', PanelsTopLeft],
  ['faculdade', 'Faculdade', GraduationCap],
  ['paginas', 'Páginas', Files],
  ['mais', 'Mais', LayoutGrid],
]
/** Telas que se abrem a partir de cada aba */
const NO_PAINEL: Tela[] = ['painel', 'treino', 'musicas']
const NO_MAIS: Tela[] = ['mais', 'entrada', 'dinheiro', 'foco', 'habitos', 'metas', 'semana', 'atendimentos', 'ajustes', 'lixeira', 'importar', 'receber']
export const Marca = ({ size = 28 }: { size?: number }) => (
  <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true">
    <rect x="8" y="4" width="12" height="8" rx="1.8" fill="var(--pes2)" />
    <path d="M2.5 13.5h23" stroke="var(--tinta)" strokeWidth="4" strokeLinecap="round" />
    <path d="M6.5 15v9M21.5 15v9" stroke="var(--tinta)" strokeWidth="3.4" strokeLinecap="round" />
  </svg>
)

function useContas(): Partial<Record<Tela, number>> {
  const hoje = useHoje()
  const cad = useCaderno()
  const t = useLiveQuery(async () => (await bd.tarefas.where('estado').equals('aberta').toArray()).filter(t => !t.lixo && t.vence && t.vence <= hoje).length, [hoje])
  const e = useLiveQuery(async () => (await bd.entrada.toArray()).filter(e => !e.lixo && e.tipo !== 'despesa').length, [])
  return { hoje: t, entrada: e, mais: e, faculdade: cad ? revisoes(cad, hoje).total : 0 }
}
const DIZ: Partial<Record<Tela, string>> = { hoje: 'para hoje', entrada: 'para organizar', mais: 'para organizar na Entrada', faculdade: 'para revisar' }

export function Lateral({ tela, pagina }: { tela: Tela; pagina?: string }) {
  const P = usePaginas()
  const fav = [...(P?.values() ?? [])].filter(p => p.fav && !p.lixo && !p.modelo).sort(naOrdem)
  const n = useContas()
  const modulos = useModulos()
  const hoje = useHoje()
  const cad = useCaderno()
  const rev = cad ? revisoes(cad, hoje).mat : {}
  const item = (h: string, nome: string, icone: ReactNode, conta?: number, aqui = false) => (
    <a key={h} href={'#/' + h} aria-current={aqui ? 'page' : undefined} className={`flex min-h-11 pointer-fine:min-h-9 items-center gap-3 rounded-xl px-3 ${aqui ? 'bg-papel font-bold text-tinta' : 'hover:bg-forte'}`}>
      {icone}
      <span className="min-w-0 flex-1 truncate">{nome}</span>
      {!!conta && <span className="text-[14px] font-bold tabular-nums">{conta}</span>}
    </a>
  )
  return (
    <nav aria-label="Principal" className="sticky top-0 hidden h-dvh w-[244px] flex-none flex-col gap-1 overflow-y-auto bg-suave p-3 pt-[max(12px,env(safe-area-inset-top))] md:flex">
      <a href="#/hoje" className="mb-2 flex items-center gap-2.5 px-2 pt-1 font-tit text-2xl font-extrabold">
        <Marca size={32} />
        Mesa
      </a>
      <button type="button" onClick={() => abrirCaptura()} className="flex min-h-11 pointer-fine:min-h-10 items-center gap-3 rounded-xl bg-azul px-3 font-semibold text-white hover:brightness-110">
        <Plus size={20} aria-hidden />
        Capturar
      </button>
      <button type="button" onClick={() => abrirBusca()} className="mb-2 flex min-h-11 pointer-fine:min-h-9 items-center gap-3 rounded-xl px-3 hover:bg-forte">
        <Search size={20} aria-hidden />
        <span className="flex-1 text-left">Buscar</span>
        <kbd className="font-sans text-[14px] text-ink2">Ctrl K</kbd>
      </button>
      {ABAS.slice(0, 2).map(([k, nome, I]) => item(k, nome, <I size={20} aria-hidden />, n[k], tela === k))}
      {item('entrada', 'Entrada', <Inbox size={20} aria-hidden />, n.entrada, tela === 'entrada')}
      {item('faculdade', 'Faculdade', <GraduationCap size={20} aria-hidden />, n.faculdade, tela === 'faculdade')}
      {!!cad?.mats.length && (
        <div className="flex flex-col gap-0.5 pl-4" role="group" aria-label="Matérias">
          {cad.mats.map(m => (
            <a key={m.id} href={'#/faculdade/materia-' + m.id} className="flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-[15px] hover:bg-forte">
              <Ponto cor={m.cor} />
              <span className="min-w-0 flex-1 truncate">{m.nome}</span>
              {!!rev[m.id] && <span className="text-[14px] text-ink2 tabular-nums">{rev[m.id]}</span>}
            </a>
          ))}
        </div>
      )}
      {modulos.map(m => {
        const I = ICONE_MODULO[m]
        return item(m, NOMES_MODULO[m], <I size={20} aria-hidden />, undefined, tela === m)
      })}
      <div className="mt-1 flex items-center">
        <div className="min-w-0 flex-1">{item('paginas', 'Páginas', <Files size={20} aria-hidden />, undefined, tela === 'paginas')}</div>
        <SoIcone rotulo="Nova página" onClick={() => abrirNova()} className="hover:bg-forte!">
          <Plus size={19} aria-hidden />
        </SoIcone>
      </div>
      {fav.length > 0 && (
        <ul aria-label="Favoritas">
          {fav.map(p => (
            <li key={p.id}>
              <a href={'#/' + abre(p.id)} aria-current={pagina === p.id ? 'page' : undefined} className={`flex min-h-10 items-center gap-2 rounded-xl px-3 text-[15px] ${pagina === p.id ? 'bg-papel font-bold text-tinta' : 'hover:bg-forte'}`}>
                <Star size={15} aria-hidden className="flex-none fill-(--m5) text-(--m5)" />
                <span className="min-w-0 truncate">{nomeDe(p)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {P && <Arvore P={P} atual={pagina} />}
      <div className="mt-auto pt-3">
        {item('lixeira', 'Lixeira', <Trash2 size={20} aria-hidden />, undefined, tela === 'lixeira')}
        {item('ajustes', 'Ajustes', <Settings size={20} aria-hidden />, undefined, tela === 'ajustes')}
      </div>
    </nav>
  )
}

export function Abas({ tela }: { tela: Tela }) {
  const n = useContas()
  return (
    <>
      {/* Dentro de uma página ou planilha o botão cobriria o que se escreve */}
      {tela !== 'p' && tela !== 'importar' && tela !== 'receber' && (
      <button
        type="button"
        aria-label="Capturar"
        onClick={() => abrirCaptura()}
        className="fixed right-4 bottom-[calc(78px+env(safe-area-inset-bottom))] z-10 grid size-15 place-items-center rounded-2xl bg-azul text-white shadow-lg md:hidden in-data-teclado:hidden"
      >
        <Plus size={28} aria-hidden />
      </button>
      )}
      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-linha bg-papel pb-[env(safe-area-inset-bottom)] md:hidden in-data-teclado:hidden">
        {ABAS.map(([k, nome, I]) => (
          <a key={k} href={'#/' + k} aria-current={tela === k ? 'page' : undefined} aria-label={n[k] ? `${nome}, ${n[k]} ${DIZ[k]}` : nome} className={`relative grid h-16 content-center justify-items-center gap-0.5 text-[13.5px] ${tela === k || (k === 'paginas' && tela === 'p') || (k === 'painel' && NO_PAINEL.includes(tela)) || (k === 'mais' && NO_MAIS.includes(tela)) ? 'font-bold text-tinta' : 'text-ink2'}`}>
            <I size={23} aria-hidden />
            {nome}
            {!!n[k] && <span aria-hidden className="absolute top-1 left-[calc(50%+9px)] min-w-5 rounded-full bg-azul px-1.5 text-center text-[12px] leading-5 font-bold text-white tabular-nums">{n[k]! > 99 ? '99+' : n[k]}</span>}
          </a>
        ))}
      </nav>
    </>
  )
}

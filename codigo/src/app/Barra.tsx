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
import { aoAlto } from './rolagem'
import type { Tela } from './rota'

const ABAS: [Tela, string, typeof Inbox][] = [
  ['hoje', 'Hoje', CalendarCheck],
  ['painel', 'Painel', PanelsTopLeft],
  ['faculdade', 'Faculdade', GraduationCap],
  ['paginas', 'Páginas', Files],
  ['mais', 'Mais', LayoutGrid],
]
/** Telas que se abrem a partir de cada aba */
const NO_PAINEL: Tela[] = ['painel', 'treino', 'musicas', 'dinheiro', 'psicologa']
const NO_HOJE: Tela[] = ['hoje', 'tarefas', 'habitos']
const NO_MAIS: Tela[] = ['mais', 'entrada', 'foco', 'metas', 'semana', 'atendimentos', 'ajustes', 'lixeira', 'importar', 'receber']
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
    <a key={h} href={'#/' + h} onClick={aoAlto(h)} aria-current={aqui ? 'page' : undefined} className={`flex min-h-11 pointer-fine:min-h-9 items-center gap-3 rounded-full px-3.5 ${aqui ? 'bg-acento font-bold text-sobre' : 'hover:bg-forte'}`}>
      {icone}
      <span className="min-w-0 flex-1 truncate">{nome}</span>
      {!!conta && <span className="text-[14px] font-bold tabular-nums">{conta}</span>}
    </a>
  )
  return (
    <nav aria-label="Principal" className="vidro sticky top-3 my-3 ml-3 hidden h-[calc(100dvh-24px)] w-[240px] flex-none flex-col gap-1 overflow-y-auto p-3 pt-[max(12px,env(safe-area-inset-top))] md:flex">
      <a href="#/hoje" className="mb-2 flex items-center gap-2.5 px-2 pt-1 font-tit text-2xl font-extrabold">
        <Marca size={32} />
        Mesa
      </a>
      <button type="button" onClick={() => abrirCaptura()} className="flex min-h-11 pointer-fine:min-h-10 items-center gap-3 rounded-full bg-acento px-3.5 font-semibold text-sobre hover:brightness-110">
        <Plus size={20} aria-hidden />
        Capturar
      </button>
      <button type="button" onClick={() => abrirBusca()} className="mb-2 flex min-h-11 pointer-fine:min-h-9 items-center gap-3 rounded-full px-3.5 hover:bg-forte">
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
              <a href={'#/' + abre(p.id)} aria-current={pagina === p.id ? 'page' : undefined} className={`flex min-h-10 items-center gap-2 rounded-full px-3.5 text-[15px] ${pagina === p.id ? 'bg-acento font-bold text-sobre' : 'hover:bg-forte'}`}>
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
      {/* Onde se escreve, o botão cobriria o texto */}
      {tela !== 'p' && tela !== 'psicologa' && tela !== 'importar' && tela !== 'receber' && (
      <button
        type="button"
        aria-label="Capturar"
        onClick={() => abrirCaptura()}
        className="fixed right-4 bottom-[calc(94px+env(safe-area-inset-bottom))] z-10 grid size-14 place-items-center rounded-full bg-acento text-sobre shadow-lg md:hidden in-data-teclado:hidden"
      >
        <Plus size={27} aria-hidden />
      </button>
      )}
      <nav aria-label="Principal" className="barra fixed inset-x-3 bottom-[calc(10px+env(safe-area-inset-bottom))] z-10 mx-auto grid max-w-[540px] grid-cols-5 p-1.5 md:hidden in-data-teclado:hidden">
        {ABAS.map(([k, nome, I]) => (
          <a key={k} href={'#/' + k} onClick={aoAlto(k)} aria-current={tela === k ? 'page' : undefined} aria-label={n[k] ? `${nome}, ${n[k]} ${DIZ[k]}` : nome} className={`relative grid h-14 content-center justify-items-center gap-0.5 rounded-full text-[clamp(10.5px,3.3vw,13px)] ${tela === k || (k === 'paginas' && tela === 'p') || (k === 'hoje' && NO_HOJE.includes(tela)) || (k === 'painel' && NO_PAINEL.includes(tela)) || (k === 'mais' && NO_MAIS.includes(tela)) ? 'bg-acento font-bold text-sobre' : 'text-ink2'}`}>
            <I size={22} aria-hidden />
            {nome}
            {!!n[k] && <span aria-hidden className="absolute top-0.5 left-[calc(50%+7px)] min-w-[18px] rounded-full bg-ink px-1 text-center text-[11.5px] leading-[18px] font-bold text-papel tabular-nums">{n[k]! > 99 ? '99+' : n[k]}</span>}
          </a>
        ))}
      </nav>
    </>
  )
}

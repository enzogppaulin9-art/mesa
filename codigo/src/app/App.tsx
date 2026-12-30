import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { Tarefa } from '../dados/esquema'
import { Moldura } from '../elo/Moldura'
import { Ajustes } from '../modulos/ajustes/Ajustes'
import { Buscar } from '../modulos/captura/Buscar'
import { Captura } from '../modulos/captura/Captura'
import { Entrada } from '../modulos/entrada/Entrada'
import { Hoje } from '../modulos/hoje/Hoje'
import { Lixeira } from '../modulos/lixeira/Lixeira'
import { Nova } from '../modulos/paginas/Nova'
import { adiantarEditor, Pagina } from '../modulos/paginas/Pagina'
import { Paginas } from '../modulos/paginas/Paginas'
import { Editar } from '../modulos/tarefas/Editar'
import { Tarefas } from '../modulos/tarefas/Tarefas'
import { useHoje } from './aparelho'
import { Avisos } from './avisos'
import { Abas, Lateral } from './Barra'
import { abrirBusca, abrirCaptura, ligaJanelas, type Janela } from './janelas'
import { TELAS, ir, trocar, useRota } from './rota'

const Importar = lazy(() => import('../modulos/importar/Importar').then(m => ({ default: m.Importar })))
const Receber = lazy(() => import('../modulos/receber/Receber').then(m => ({ default: m.Receber })))
const NOMES = { hoje: 'Hoje', tarefas: 'Tarefas', entrada: 'Entrada', faculdade: 'Faculdade', paginas: 'Páginas', p: 'Página', importar: 'Importar', receber: 'Receber', ajustes: 'Ajustes', lixeira: 'Lixeira' }

export function App() {
  const { tela, arg } = useRota()
  const hoje = useHoje()
  const [j, poeJ] = useState<Janela>(null)
  const [tarefa, abreTarefa] = useState<Tarefa | null>(null)
  const principal = useRef<HTMLElement>(null)
  // Cada página conta como uma tela: trocar de uma para outra volta ao alto
  const onde = tela === 'p' ? 'p/' + arg : tela
  const antes = useRef(onde)
  const fac = tela === 'faculdade'

  useEffect(() => {
    ligaJanelas(poeJ)
    return () => ligaJanelas(null)
  }, [])
  useEffect(() => {
    if (tela !== 'p') document.title = tela === 'hoje' ? 'Mesa' : `${NOMES[tela]}, Mesa`
    if (antes.current !== onde) {
      antes.current = onde
      scrollTo(0, 0)
      if (!fac) principal.current?.focus({ preventScroll: true })
    }
  }, [onde, fac])
  useEffect(() => {
    const t = setTimeout(adiantarEditor, 4000)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    // Atalho do ícone (segurar o ícone do app): abre a captura por cima do Hoje
    const olha = () => {
      if (location.hash !== '#/capturar') return
      trocar('hoje')
      abrirCaptura()
    }
    olha()
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!document.querySelector('dialog[open]')) abrirBusca()
        return
      }
      const a = e.target as HTMLElement
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || a.closest?.('input, textarea, select, [contenteditable]')) return
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        abrirCaptura()
      } else if (/^[1-5]$/.test(e.key)) ir(TELAS[+e.key - 1]!)
    }
    addEventListener('hashchange', olha)
    addEventListener('keydown', tecla)
    return () => {
      removeEventListener('hashchange', olha)
      removeEventListener('keydown', tecla)
    }
  }, [])

  return (
    <>
      <div className="flex min-h-full" inert={fac}>
        <Lateral tela={tela} pagina={tela === 'p' ? arg : undefined} />
        <main ref={principal} tabIndex={-1} className={`mx-auto min-w-0 flex-1 ${tela === 'p' ? 'max-w-[1700px]' : 'max-w-[1180px]'} px-4 pt-[max(18px,env(safe-area-inset-top))] pb-44 md:px-10 md:pt-9 md:pb-16`}>
          {tela === 'hoje' && <Hoje />}
          {tela === 'tarefas' && <Tarefas />}
          {tela === 'entrada' && <Entrada />}
          {tela === 'paginas' && <Paginas arg={arg} />}
          {tela === 'p' && <Pagina key={arg} id={arg} />}
          {tela === 'importar' && (
            <Suspense fallback={null}>
              <Importar key={arg} arg={arg} />
            </Suspense>
          )}
          {tela === 'receber' && (
            <Suspense fallback={null}>
              <Receber arg={arg} />
            </Suspense>
          )}
          {tela === 'ajustes' && <Ajustes />}
          {tela === 'lixeira' && <Lixeira />}
        </main>
        {!fac && <Abas tela={tela} />}
      </div>
      <Moldura visivel={fac} arg={fac ? arg : ''} />
      <Avisos alto={!fac} />
      {j?.t === 'captura' && <Captura inicial={j.texto} aoFechar={() => poeJ(null)} />}
      {j?.t === 'busca' && <Buscar aoFechar={() => poeJ(a => (a?.t === 'busca' ? null : a))} abreTarefa={abreTarefa} capturar={abrirCaptura} />}
      {j?.t === 'nova' && <Nova pai={j.pai} aoFechar={() => poeJ(null)} />}
      {tarefa && <Editar t={tarefa} hoje={hoje} aoFechar={() => abreTarefa(null)} />}
    </>
  )
}

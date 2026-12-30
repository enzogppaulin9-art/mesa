import { useEffect, useRef, useState } from 'react'
import type { Tarefa } from '../dados/esquema'
import { Moldura } from '../elo/Moldura'
import { Ajustes } from '../modulos/ajustes/Ajustes'
import { Buscar } from '../modulos/captura/Buscar'
import { Captura } from '../modulos/captura/Captura'
import { Entrada } from '../modulos/entrada/Entrada'
import { Hoje } from '../modulos/hoje/Hoje'
import { Lixeira } from '../modulos/lixeira/Lixeira'
import { Editar } from '../modulos/tarefas/Editar'
import { Tarefas } from '../modulos/tarefas/Tarefas'
import { useHoje } from './aparelho'
import { Avisos } from './avisos'
import { Abas, Lateral } from './Barra'
import { abrirBusca, abrirCaptura, ligaJanelas, type Janela } from './janelas'
import { TELAS, ir, trocar, useRota } from './rota'

const NOMES = { hoje: 'Hoje', tarefas: 'Tarefas', entrada: 'Entrada', faculdade: 'Faculdade', ajustes: 'Ajustes', lixeira: 'Lixeira' }

export function App() {
  const { tela, arg } = useRota()
  const hoje = useHoje()
  const [j, poeJ] = useState<Janela>(null)
  const [tarefa, abreTarefa] = useState<Tarefa | null>(null)
  const principal = useRef<HTMLElement>(null)
  const antes = useRef(tela)
  const fac = tela === 'faculdade'

  useEffect(() => {
    ligaJanelas(poeJ)
    return () => ligaJanelas(null)
  }, [])
  useEffect(() => {
    document.title = tela === 'hoje' ? 'Mesa' : `${NOMES[tela]}, Mesa`
    if (antes.current !== tela) {
      antes.current = tela
      scrollTo(0, 0)
      if (!fac) principal.current?.focus({ preventScroll: true })
    }
  }, [tela, fac])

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
      } else if (/^[1-4]$/.test(e.key)) ir(TELAS[+e.key - 1]!)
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
        <Lateral tela={tela} />
        <main ref={principal} tabIndex={-1} className="mx-auto min-w-0 max-w-[1180px] flex-1 px-4 pt-[max(18px,env(safe-area-inset-top))] pb-44 md:px-10 md:pt-9 md:pb-16">
          {tela === 'hoje' && <Hoje />}
          {tela === 'tarefas' && <Tarefas />}
          {tela === 'entrada' && <Entrada />}
          {tela === 'ajustes' && <Ajustes />}
          {tela === 'lixeira' && <Lixeira />}
        </main>
        {!fac && <Abas tela={tela} />}
      </div>
      <Moldura visivel={fac} arg={fac ? arg : ''} />
      <Avisos alto={!fac} />
      {j?.t === 'captura' && <Captura inicial={j.texto} aoFechar={() => poeJ(null)} />}
      {j?.t === 'busca' && <Buscar aoFechar={() => poeJ(a => (a?.t === 'busca' ? null : a))} abreTarefa={abreTarefa} capturar={abrirCaptura} />}
      {tarefa && <Editar t={tarefa} hoje={hoje} aoFechar={() => abreTarefa(null)} />}
    </>
  )
}

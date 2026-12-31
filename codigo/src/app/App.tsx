import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type LazyExoticComponent } from 'react'
import { MODULOS, type Modulo, type Tarefa } from '../dados/esquema'
import { Moldura } from '../elo/Moldura'
import { Ajustes } from '../modulos/ajustes/Ajustes'
import { Buscar } from '../modulos/captura/Buscar'
import { Captura } from '../modulos/captura/Captura'
import { Entrada } from '../modulos/entrada/Entrada'
import { FocoAndando } from '../modulos/foco/Andando'
import { Hoje } from '../modulos/hoje/Hoje'
import { Lixeira } from '../modulos/lixeira/Lixeira'
import { Mais } from '../modulos/mais/Mais'
import { NOMES_MODULO } from '../modulos/nucleo/telas'
import { AvisoPin } from '../modulos/nucleo/AvisoPin'
import { Trancado } from '../modulos/nucleo/Trancado'
import { Nova } from '../modulos/paginas/Nova'
import { adiantarEditor, Pagina } from '../modulos/paginas/Pagina'
import { Paginas } from '../modulos/paginas/Paginas'
import { Pedidos } from '../modulos/claude/Pedidos'
import { Conflitos } from '../modulos/sinc/Conflitos'
import { Ligar } from '../modulos/sinc/Ligar'
import { Editar } from '../modulos/tarefas/Editar'
import { Tarefas } from '../modulos/tarefas/Tarefas'
import { useHoje } from './aparelho'
import { Avisos } from './avisos'
import { Abas, Lateral } from './Barra'
import { Cena } from './Cena'
import { abrirBusca, abrirCaptura, ligaJanelas, type Janela } from './janelas'
import { useAltura } from './rolagem'
import { TELAS, ir, trocar, useRota, type Tela } from './rota'
import { MARCA_PLANILHA } from '../dados/recado'
import { PROTEGIDOS, useFechado } from './tranca'

const Importar = lazy(() => import('../modulos/importar/Importar').then(m => ({ default: m.Importar })))
const Receber = lazy(() => import('../modulos/receber/Receber').then(m => ({ default: m.Receber })))
const cedo = {
  Painel: () => import('../modulos/painel/Painel'),
  Treino: () => import('../modulos/treino/Treino'),
  Musicas: () => import('../modulos/musicas/Musicas'),
  Dinheiro: () => import('../modulos/dinheiro/Dinheiro'),
  Foco: () => import('../modulos/foco/Foco'),
  Habitos: () => import('../modulos/habitos/Habitos'),
  Metas: () => import('../modulos/metas/Metas'),
  Semana: () => import('../modulos/semana/Semana'),
  Atendimentos: () => import('../modulos/atendimentos/Atendimentos'),
  Psicologa: () => import('../modulos/psicologa/Psicologa'),
}
const Painel = lazy(() => cedo.Painel().then(m => ({ default: m.Painel })))
const TelaModulo: Record<Modulo, LazyExoticComponent<ComponentType<{ arg: string }>>> = {
  treino: lazy(() => cedo.Treino().then(m => ({ default: m.Treino }))),
  musicas: lazy(() => cedo.Musicas().then(m => ({ default: m.Musicas }))),
  dinheiro: lazy(() => cedo.Dinheiro().then(m => ({ default: m.Dinheiro }))),
  foco: lazy(() => cedo.Foco().then(m => ({ default: m.Foco }))),
  habitos: lazy(() => cedo.Habitos().then(m => ({ default: m.Habitos }))),
  metas: lazy(() => cedo.Metas().then(m => ({ default: m.Metas }))),
  semana: lazy(() => cedo.Semana().then(m => ({ default: m.Semana }))),
  atendimentos: lazy(() => cedo.Atendimentos().then(m => ({ default: m.Atendimentos }))),
  psicologa: lazy(() => cedo.Psicologa().then(m => ({ default: m.Psicologa }))),
}
const NOMES: Record<Tela, string> = { hoje: 'Hoje', painel: 'Painel', tarefas: 'Tarefas', entrada: 'Entrada', faculdade: 'Faculdade', paginas: 'Páginas', mais: 'Mais', p: 'Página', importar: 'Importar', receber: 'Receber', conflitos: 'Conflitos', pedidos: 'Pedidos ao Claude', ligar: 'Ligar este aparelho', ajustes: 'Ajustes', lixeira: 'Lixeira', ...NOMES_MODULO }

export function App() {
  const { tela, arg } = useRota()
  const hoje = useHoje()
  const [j, poeJ] = useState<Janela>(null)
  const [tarefa, abreTarefa] = useState<Tarefa | null>(null)
  const principal = useRef<HTMLElement>(null)
  // Cada página conta como uma tela: trocar de uma para outra volta ao alto
  const onde = ['p', 'treino', 'habitos', 'metas', 'semana'].includes(tela) || (tela === 'psicologa' && /^[rt]-/.test(arg)) ? tela + '/' + arg : tela
  const antes = useRef(onde)
  const fac = tela === 'faculdade'
  const modulo = MODULOS.find(m => m === tela)
  const fechada = useFechado(modulo)
  const altura = tela === 'painel' ? tela : arg === 'planilhas' && modulo && !fechada ? tela + '/' + arg : ''
  useAltura(altura)
  // Durante o treino, a tela é só dele
  const fazendo = tela === 'treino' && arg.startsWith('fazer-')

  useEffect(() => {
    ligaJanelas(poeJ)
    return () => ligaJanelas(null)
  }, [])
  useEffect(() => {
    if (tela !== 'p') document.title = tela === 'hoje' ? 'Mesa' : `${NOMES[tela]}, Mesa`
    if (antes.current !== onde) {
      antes.current = onde
      if (!altura) scrollTo(0, 0)
      // Uma tela que já abriu com o cursor em um campo fica com ele
      if (!fac && !document.activeElement?.closest('main textarea, main input')) principal.current?.focus({ preventScroll: true })
    }
  }, [onde, fac])
  useEffect(() => {
    const t = setTimeout(() => {
      adiantarEditor()
      for (const f of Object.values(cedo)) f().catch(() => {})
    }, 4000)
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
      } else if (/^[1-4]$/.test(e.key)) ir(TELAS[+e.key - 1]!)
    }
    addEventListener('hashchange', olha)
    addEventListener('keydown', tecla)
    return () => {
      removeEventListener('hashchange', olha)
      removeEventListener('keydown', tecla)
    }
  }, [])

  // Onde se escreve ou se confere muita coisa, a cena fica só turva
  // Trazer uma planilha para Dinheiro ou Músicas ainda é estar no Painel
  const menu: Tela = tela === 'importar' && arg.startsWith('no-') ? 'painel' : tela
  const calma = ['p', 'importar', 'receber', 'conflitos'].includes(tela) || (tela === 'psicologa' && arg.startsWith('r-'))
  return (
    <>
      <Cena calma={calma} />
      <div className="flex min-h-full" inert={fac}>
        <Lateral tela={menu === tela ? tela : (arg.slice(3) as Tela)} pagina={tela === 'p' ? arg : undefined} />
        <main ref={principal} tabIndex={-1} data-calma-tela={calma || undefined} className={`mx-auto min-w-0 flex-1 ${calma ? '' : 'sobre-cena'} ${tela === 'p' ? 'max-w-[1700px]' : 'max-w-[1180px]'} px-4 pt-[max(18px,env(safe-area-inset-top))] pb-44 md:px-8 md:pt-8 md:pb-16`}>
          {tela === 'hoje' && <Hoje />}
          {tela === 'painel' && (
            <Suspense fallback={null}>
              <Painel />
            </Suspense>
          )}
          {tela === 'tarefas' && <Tarefas />}
          {tela === 'entrada' && <Entrada />}
          {tela === 'paginas' && <Paginas arg={arg} />}
          {tela === 'p' && <Pagina key={arg} id={arg} />}
          {tela === 'importar' && (
            <Suspense fallback={null}>
              {/* A planilha que chega pelo endereço sai dele logo depois: continua sendo a mesma tela */}
              <Importar key={arg.startsWith(MARCA_PLANILHA) ? '' : arg} arg={arg} />
            </Suspense>
          )}
          {tela === 'receber' && (
            <Suspense fallback={null}>
              <Receber arg={arg} />
            </Suspense>
          )}
          {tela === 'mais' && <Mais />}
          {modulo &&
            (fechada ? (
              <Trancado nome={NOMES[modulo]} />
            ) : (
              <Suspense fallback={null}>
                {PROTEGIDOS.includes(modulo) && <AvisoPin />}
                {(() => {
                  const T = TelaModulo[modulo]
                  return <T key={modulo} arg={arg} />
                })()}
              </Suspense>
            ))}
          {tela === 'conflitos' && <Conflitos />}
          {tela === 'pedidos' && <Pedidos />}
          {tela === 'ligar' && <Ligar arg={arg} />}
          {tela === 'ajustes' && <Ajustes />}
          {tela === 'lixeira' && <Lixeira />}
        </main>
        {!fac && !fazendo && <Abas tela={menu} />}
      </div>
      <Moldura visivel={fac} arg={fac ? arg : ''} />
      <FocoAndando longe={tela !== 'foco' && !fac && !fazendo} />
      <Avisos alto={!fac} />
      {j?.t === 'captura' && <Captura inicial={j.texto} aoFechar={() => poeJ(null)} />}
      {j?.t === 'busca' && <Buscar aoFechar={() => poeJ(a => (a?.t === 'busca' ? null : a))} abreTarefa={abreTarefa} capturar={abrirCaptura} />}
      {j?.t === 'nova' && <Nova pai={j.pai} aoFechar={() => poeJ(null)} />}
      {tarefa && <Editar t={tarefa} hoje={hoje} aoFechar={() => abreTarefa(null)} />}
    </>
  )
}

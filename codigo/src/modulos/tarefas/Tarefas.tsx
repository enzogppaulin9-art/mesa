import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { bd } from '../../dados/banco'
import { somaDias, type Dia } from '../../dados/datas'
import type { Tarefa } from '../../dados/esquema'
import { gravar } from '../../dados/gravar'
import { useCaderno, type Materia } from '../../elo/caderno'
import { quantos } from '../../motor/texto'
import { Botao, Lista, Nada, Seta } from '../../ui/ui'
import { ordem } from './acoes'
import { Editar, type Rascunho } from './Editar'
import { Linha } from './Linha'

/** Todas as tarefas em grupos. É a mesma lista no Hoje e na tela só dela */
export function ListaTarefas({ L, hoje, mats, abre, mat, poeMat, passo = 40 }: { L: Tarefa[]; hoje: Dia; mats: Materia[]; abre: (t: Rascunho) => void; mat: string; poeMat: (m: string) => void; passo?: number }) {
  const usadas = mats.filter(m => L.some(t => t.mat === m.id && t.estado === 'aberta'))
  const so = usadas.some(m => m.id === mat) ? mat : ''
  const V = L.filter(t => !so || t.mat === so)
  const A = V.filter(t => t.estado === 'aberta').sort(ordem)
  const F = V.filter(t => t.estado === 'feita').sort((a, b) => (b.feitaEm ?? 0) - (a.feitaEm ?? 0))
  const semana = somaDias(hoje, 7)
  const atraso = A.filter(t => t.vence && t.vence < hoje)
  const G: [string, Tarefa[]][] = [
    ['Atrasadas', atraso],
    ['Para hoje', A.filter(t => t.vence === hoje)],
    ['Próximos 7 dias', A.filter(t => t.vence && t.vence > hoje && t.vence <= semana)],
    ['Depois', A.filter(t => t.vence && t.vence > semana)],
    ['Sem dia', A.filter(t => !t.vence)],
  ]
  return (
    <>
      {usadas.length > 0 && (
        <div role="group" aria-label="Mostrar só uma matéria" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          {[{ id: '', nome: 'Todas' }, ...usadas].map(m => (
            <Botao key={m.id} jeito={so === m.id ? 'cheio' : 'leve'} aria-pressed={so === m.id} className="flex-none max-md:min-h-10 max-md:px-3 max-md:text-[15px]" onClick={() => poeMat(m.id)}>
              {m.nome}
            </Botao>
          ))}
        </div>
      )}
      {G.filter(([, T]) => T.length).map(([n, T]) => (
        <section key={n} className="mb-5">
          <header className="flex min-h-9 items-center justify-between gap-3">
            <h3 className={`text-[17px] font-bold ${n === 'Atrasadas' ? 'text-alerta' : ''}`}>
              {n} <span className="font-sans text-[15px] font-medium text-ink2">{T.length}</span>
            </h3>
            {n === 'Atrasadas' && (
              <Botao
                jeito="texto"
                onClick={() =>
                  fazer(
                    gravar(T.map(t => ({ tabela: 'tarefas', id: t.id, campos: { vence: hoje } }) as const)),
                    `${quantos(T.length, 'tarefa passou', 'tarefas passaram')} para hoje.`,
                  )
                }
              >
                Passar para hoje
              </Botao>
            )}
          </header>
          <Lista L={T} passo={passo} item={t => <Linha key={t.id} t={t} hoje={hoje} mats={mats} abre={abre} semDia={n === 'Para hoje'} />} />
        </section>
      ))}
      {!A.length && <Nada>{F.length ? 'Nada em aberto.' : 'Escreva algo como “entregar relatório sexta 14h” no botão de captura, e a tarefa já nasce com dia e hora.'}</Nada>}
      {F.length > 0 && (
        <details className="mt-4 border-t border-linha pt-2">
          <summary className="flex min-h-11 items-center font-semibold">
            {quantos(F.length, 'tarefa concluída', 'tarefas concluídas')}
            <Seta />
          </summary>
          <Lista L={F} passo={20} item={t => <Linha key={t.id} t={t} hoje={hoje} mats={mats} abre={abre} />} />
        </details>
      )}
    </>
  )
}

/** A lista em uma tela só dela. Fora do menu: o lugar das tarefas é o Hoje, e aqui chegam os endereços antigos */
export function Tarefas() {
  const hoje = useHoje()
  const mats = useCaderno()?.mats ?? []
  const [mat, poeMat] = useState('')
  const [aberta, abre] = useState<Rascunho | null>(null)
  const L = useLiveQuery(async () => (await bd.tarefas.toArray()).filter(t => !t.lixo), [])
  if (!L) return null
  return (
    <>
      <Cabeca titulo="Tarefas">
        <Botao jeito="cheio" onClick={() => abre({ mat: mat || undefined })}>
          <Plus size={19} aria-hidden />
          Nova
        </Botao>
      </Cabeca>
      <div className="vidro max-w-3xl px-4 py-3">
        <ListaTarefas L={L} hoje={hoje} mats={mats} abre={abre} mat={mat} poeMat={poeMat} />
      </div>
      {aberta && <Editar t={aberta} hoje={hoje} aoFechar={() => abre(null)} />}
    </>
  )
}

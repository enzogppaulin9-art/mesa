import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { Cabeca } from '../../app/Cabeca'
import { bd } from '../../dados/banco'
import { somaDias } from '../../dados/datas'
import type { Tarefa } from '../../dados/esquema'
import { useCaderno } from '../../elo/caderno'
import { quantos } from '../../motor/texto'
import { Botao, Lista, Nada, Seta } from '../../ui/ui'
import { ordem } from './acoes'
import { Editar, type Rascunho } from './Editar'
import { Linha } from './Linha'

export function Tarefas() {
  const hoje = useHoje()
  const mats = useCaderno()?.mats ?? []
  const [mat, poeMat] = useState('')
  const [aberta, abre] = useState<Rascunho | null>(null)
  const L = useLiveQuery(async () => (await bd.tarefas.toArray()).filter(t => !t.lixo), [])
  if (!L) return null
  const usadas = mats.filter(m => L.some(t => t.mat === m.id && t.estado === 'aberta'))
  const V = L.filter(t => !mat || t.mat === mat)
  const A = V.filter(t => t.estado === 'aberta').sort(ordem)
  const F = V.filter(t => t.estado === 'feita').sort((a, b) => (b.feitaEm ?? 0) - (a.feitaEm ?? 0))
  const semana = somaDias(hoje, 7)
  const G: [string, Tarefa[]][] = [
    ['Atrasadas', A.filter(t => t.vence && t.vence < hoje)],
    ['Hoje', A.filter(t => t.vence === hoje)],
    ['Próximos 7 dias', A.filter(t => t.vence && t.vence > hoje && t.vence <= semana)],
    ['Depois', A.filter(t => t.vence && t.vence > semana)],
    ['Sem dia', A.filter(t => !t.vence)],
  ]
  return (
    <>
      <Cabeca titulo="Tarefas">
        <Botao jeito="cheio" onClick={() => abre({ mat: mat || undefined })}>
          <Plus size={19} aria-hidden />
          Nova
        </Botao>
      </Cabeca>
      <div className="max-w-3xl">
        {usadas.length > 0 && (
          <div role="group" aria-label="Mostrar só uma matéria" className="mb-5 flex flex-wrap gap-2">
            {[{ id: '', nome: 'Todas' }, ...usadas].map(m => (
              <Botao key={m.id} jeito={mat === m.id ? 'cheio' : 'leve'} aria-pressed={mat === m.id} onClick={() => poeMat(m.id)}>
                {m.nome}
              </Botao>
            ))}
          </div>
        )}
        {G.filter(([, T]) => T.length).map(([n, T]) => (
          <section key={n} className="mb-7">
            <h2 className={`mb-1 text-lg font-bold ${n === 'Atrasadas' ? 'text-alerta' : ''}`}>
              {n} <span className="font-sans text-[15px] font-medium text-ink2">{T.length}</span>
            </h2>
            <Lista L={T} item={t => <Linha key={t.id} t={t} hoje={hoje} mats={mats} abre={abre} semDia={n === 'Hoje'} />} />
          </section>
        ))}
        {!A.length && <Nada>{F.length ? 'Nada em aberto.' : 'Escreva algo como “entregar relatório sexta 14h” no botão de captura, e a tarefa já nasce com dia e hora.'}</Nada>}
        {F.length > 0 && (
          <details className="mt-8 border-t border-linha pt-3">
            <summary className="flex min-h-11 items-center font-semibold">{quantos(F.length, 'tarefa concluída', 'tarefas concluídas')}<Seta /></summary>
            <Lista L={F} passo={20} item={t => <Linha key={t.id} t={t} hoje={hoje} mats={mats} abre={abre} />} />
          </details>
        )}
      </div>
      {aberta && <Editar t={aberta} hoje={hoje} aoFechar={() => abre(null)} />}
    </>
  )
}

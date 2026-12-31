import { useState } from 'react'
import { fazer } from '../../app/avisos'
import { diaDaSemana, somaDias, type Dia } from '../../dados/datas'
import type { Repete, Tarefa } from '../../dados/esquema'
import { criar, excluir, mudar } from '../../dados/gravar'
import { useCaderno } from '../../elo/caderno'
import { useMetasAtivas } from '../nucleo/ganchos'
import { SEMANA, primeira, repeteFalado } from '../../motor/repete'
import { Botao, Dialogo, Rotulo } from '../../ui/ui'

export type Rascunho = Partial<Tarefa>

/** Dia, hora, repetição e matéria: os mesmos campos na captura e na edição */
export function CamposTarefa({ v, muda, hoje }: { v: Rascunho; muda: (m: Rascunho) => void; hoje: Dia }) {
  const mats = useCaderno()?.mats ?? []
  const rapidos: [string, Dia | undefined][] = [
    ['Hoje', hoje],
    ['Amanhã', somaDias(hoje, 1)],
    ['Sem dia', undefined],
  ]
  const base = v.vence ?? hoje
  const R: [string, Repete | undefined][] = [
    ['Não repete', undefined],
    ['Todo dia', { t: 'dia' }],
    ['Dias úteis', { t: 'util' }],
    ['Alguns dias da semana', { t: 'semana', d: v.repete?.t === 'semana' ? v.repete.d : [diaDaSemana(base)] }],
    [`Todo mês, no dia ${v.repete?.t === 'mes' ? v.repete.d : +base.slice(8)}`, { t: 'mes', d: v.repete?.t === 'mes' ? v.repete.d : +base.slice(8) }],
  ]
  const repetir = (r: Repete | undefined) => muda({ repete: r, ...(r && { vence: primeira(r, v.vence ?? hoje) }) })
  return (
    <div className="grid gap-4">
      <fieldset>
        <legend className="mb-1 text-[15px] font-semibold">Dia</legend>
        <div className="flex flex-wrap gap-2">
          {rapidos.map(([n, d]) => (
            <Botao key={n} jeito={v.vence === d ? 'cheio' : 'leve'} aria-pressed={v.vence === d} onClick={() => muda(d ? { vence: d } : { vence: undefined, hora: undefined, repete: undefined })}>
              {n}
            </Botao>
          ))}
          <input type="date" aria-label="Outro dia" className="campo w-auto! flex-1" value={v.vence ?? ''} onChange={e => muda({ vence: e.target.value || undefined })} />
        </div>
      </fieldset>
      {v.vence && (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] gap-3">
          <Rotulo t="Hora">
            <input type="time" className="campo" value={v.hora ?? ''} onChange={e => muda({ hora: e.target.value || undefined })} />
          </Rotulo>
          <Rotulo t="Repetir">
            <select className="campo" value={v.repete?.t ?? ''} onChange={e => repetir(R.find(([, r]) => (r?.t ?? '') === e.target.value)?.[1])}>
              {R.map(([n, r]) => (
                <option key={n} value={r?.t ?? ''}>
                  {n}
                </option>
              ))}
            </select>
          </Rotulo>
        </div>
      )}
      {v.vence && v.repete?.t === 'semana' && (
        <div role="group" aria-label={`Dias: ${repeteFalado(v.repete)}`} className="flex gap-1.5">
          {[1, 2, 3, 4, 5, 6, 0].map(d => {
            const L = v.repete?.t === 'semana' ? v.repete.d : []
            const tem = L.includes(d)
            return (
              <button
                key={d}
                type="button"
                aria-pressed={tem}
                aria-label={SEMANA[d]}
                onClick={() => {
                  const N = tem ? L.filter(x => x !== d) : [...L, d]
                  if (N.length) repetir({ t: 'semana', d: N })
                }}
                className={`min-h-11 flex-1 rounded-xl font-semibold ${tem ? 'bg-acento text-sobre' : 'bg-suave text-ink2'}`}
              >
                {SEMANA[d]!.charAt(0).toUpperCase()}
              </button>
            )
          })}
        </div>
      )}
      {(mats.length > 0 || v.mat) && (
        <Rotulo t="Matéria">
          <select className="campo" value={v.mat ?? ''} onChange={e => muda({ mat: e.target.value || undefined })}>
            <option value="">Nenhuma</option>
            {v.mat && !mats.some(m => m.id === v.mat) && <option value={v.mat}>Matéria que saiu do Caderno</option>}
            {mats.map(m => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </select>
        </Rotulo>
      )}
      <DaMeta v={v} muda={muda} />
    </div>
  )
}

/** A meta a que a tarefa pertence. Só aparece para quem tem metas */
function DaMeta({ v, muda }: { v: Rascunho; muda: (m: Rascunho) => void }) {
  const metas = useMetasAtivas(v.meta)
  if (!metas?.length) return null
  return (
    <Rotulo t="Meta">
      <select className="campo" value={v.meta ?? ''} onChange={e => muda({ meta: e.target.value || undefined })}>
        <option value="">Nenhuma</option>
        {metas.map(m => (
          <option key={m.id} value={m.id}>
            {m.nome}
          </option>
        ))}
      </select>
    </Rotulo>
  )
}

export function Editar({ t, hoje, aoFechar }: { t: Rascunho; hoje: Dia; aoFechar: () => void }) {
  const [v, poe] = useState<Rascunho>(t)
  const muda = (m: Rascunho) => poe(a => ({ ...a, ...m }))
  const salva = async () => {
    const titulo = v.titulo?.trim()
    if (!titulo) return
    const campos = { titulo, detalhe: v.detalhe?.trim() || undefined, vence: v.vence, hora: v.vence ? v.hora : undefined, repete: v.vence ? v.repete : undefined, mat: v.mat, meta: v.meta }
    if (await fazer(t.id ? mudar('tarefas', t.id, campos) : criar('tarefas', { ...campos, estado: 'aberta' }), t.id ? undefined : 'Tarefa criada.')) aoFechar()
  }
  return (
    <Dialogo titulo={t.id ? 'Tarefa' : 'Nova tarefa'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={e => {
          e.preventDefault()
          salva()
        }}
      >
        <Rotulo t="O que é">
          <input className="campo" maxLength={300} required value={v.titulo ?? ''} onChange={e => muda({ titulo: e.target.value })} {...(!t.titulo && { 'data-foco': true })} />
        </Rotulo>
        <CamposTarefa v={v} muda={muda} hoje={hoje} />
        <Rotulo t="Detalhes">
          <textarea className="campo" rows={3} maxLength={5000} value={v.detalhe ?? ''} onChange={e => muda({ detalhe: e.target.value })} />
        </Rotulo>
        <footer className="flex justify-between gap-3">
          {t.id ? (
            <Botao
              jeito="risco"
              onClick={async () => {
                if (await fazer(excluir('tarefas', t.id!), 'Foi para a lixeira.')) aoFechar()
              }}
            >
              Excluir
            </Botao>
          ) : (
            <span />
          )}
          <Botao type="submit" jeito="cheio">
            Salvar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

import { useState } from 'react'
import { fazer } from '../../app/avisos'
import type { Dia } from '../../dados/datas'
import type { Valor } from '../../dados/esquema'
import { gravar } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { SEMANA } from '../../motor/repete'
import { Botao, Dialogo, Escolha, Rotulo } from '../../ui/ui'
import { Fichas } from '../nucleo/pecas'
import { celulas, garantir, novaLinhaDe } from '../nucleo/modulo'
import { AUTOS, type Auto, type Habito } from './contas'

export type RascunhoHabito = Partial<Omit<Habito, 'ini'>> & { nome: string }
/** Sugestões que já vêm montadas. As primeiras se marcam sozinhas */
export const SUGESTOES: RascunhoHabito[] = [
  { nome: 'Revisar os cartões', jeito: 'todo', auto: 'caderno' },
  { nome: 'Treinar', jeito: 'vezes', vezes: 3, auto: 'treino' },
  { nome: 'Praticar música', jeito: 'vezes', vezes: 3, auto: 'musica' },
  { nome: 'Estudar com foco', jeito: 'dias', dias: [1, 2, 3, 4, 5], auto: 'foco', quanto: 50, unid: 'min' },
  { nome: 'Beber água', jeito: 'todo', quanto: 8, unid: 'copos' },
  { nome: 'Dormir cedo', jeito: 'todo' },
  { nome: 'Ler', jeito: 'todo', quanto: 10, unid: 'páginas' },
]
export const celulasDoHabito = (h: RascunhoHabito): Record<string, Valor | undefined> => {
  const jeito = h.jeito ?? 'todo'
  return {
    nome: h.nome.trim().slice(0, 200),
    jeito,
    dias: jeito === 'dias' ? (h.dias ?? []).map(d => 'd' + d) : undefined,
    vezes: jeito === 'vezes' ? (h.vezes ?? 3) : undefined,
    quanto: h.quanto || undefined,
    unid: (h.quanto && h.unid?.trim()) || undefined,
    auto: h.auto,
    meta: h.meta ? [h.meta] : undefined,
    notas: h.notas?.trim() || undefined,
  }
}
export async function criarHabito(h: RascunhoHabito, hoje: Dia, id = novoId()): Promise<string | null> {
  await garantir('habitos')
  return (await fazer(gravar([novaLinhaDe('m-habitos', { ...celulasDoHabito(h), ini: hoje }, id)]), `${h.nome.trim()} entrou nos hábitos.`)) ? id : null
}

export function EditarHabito({ h, hoje, metas, aoFechar, aoCriar }: { h: Partial<Habito>; hoje: Dia; metas: { id: string; nome: string }[]; aoFechar: () => void; aoCriar?: (id: string) => void }) {
  const [v, poe] = useState<Partial<Habito>>({ jeito: 'todo', ...h })
  const [quanto, poeQuanto] = useState(h.quanto ? String(h.quanto).replace('.', ',') : '')
  const muda = (m: Partial<Habito>) => poe(a => ({ ...a, ...m }))
  const jeito = v.jeito ?? 'todo'
  const q = Math.max(0, parseFloat(quanto.replace(',', '.')) || 0)
  const autos = (Object.keys(AUTOS) as Auto[]).map(id => ({ id, nome: AUTOS[id].nome }))
  return (
    <Dialogo titulo={h.id ? 'Hábito' : 'Novo hábito'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          const nome = v.nome?.trim()
          if (!nome || (jeito === 'dias' && !v.dias?.length)) return
          const r = { ...v, nome, quanto: q }
          if (h.id) {
            if (await fazer(gravar([celulas(h.id, celulasDoHabito(r))]))) aoFechar()
          } else {
            const id = await criarHabito(r, hoje)
            if (id) aoFechar(), aoCriar?.(id)
          }
        }}
      >
        <Rotulo t="O que você quer fazer">
          <input className="campo" required maxLength={200} value={v.nome ?? ''} onChange={e => muda({ nome: e.target.value })} {...(!h.nome && { 'data-foco': true })} />
        </Rotulo>
        <Escolha rotulo="Quando" valor={jeito} opcoes={[['todo', 'Todo dia'], ['dias', 'Dias certos'], ['vezes', 'Vezes na semana']]} muda={x => muda({ jeito: x, ...(x === 'dias' && !v.dias?.length && { dias: [1, 2, 3, 4, 5] }), ...(x === 'vezes' && !v.vezes && { vezes: 3 }) })} />
        {jeito === 'dias' && (
          <div role="group" aria-label="Dias da semana" className="flex gap-1.5">
            {[1, 2, 3, 4, 5, 6, 0].map(d => {
              const sim = !!v.dias?.includes(d)
              return (
                <button key={d} type="button" aria-pressed={sim} aria-label={SEMANA[d]} onClick={() => muda({ dias: sim ? v.dias!.filter(x => x !== d) : [...(v.dias ?? []), d] })} className={`min-h-11 flex-1 rounded-xl font-semibold ${sim ? 'bg-acento text-sobre' : 'bg-suave text-ink2'}`}>
                  {SEMANA[d]!.charAt(0).toUpperCase()}
                </button>
              )
            })}
          </div>
        )}
        {jeito === 'dias' && !v.dias?.length && <p role="alert" className="-mt-2 text-alerta">Escolha pelo menos um dia.</p>}
        {jeito === 'vezes' && (
          <div role="group" aria-label="Quantas vezes por semana" className="flex gap-1.5">
            {[1, 2, 3, 4, 5, 6].map(n => (
              <button key={n} type="button" aria-pressed={v.vezes === n} onClick={() => muda({ vezes: n })} className={`min-h-11 flex-1 rounded-xl font-semibold tabular-nums ${v.vezes === n ? 'bg-acento text-sobre' : 'bg-suave text-ink2'}`}>
                {n}
              </button>
            ))}
          </div>
        )}
        <div>
          <Fichas rotulo="Marcar sozinho pelo que eu já registro em" valor={v.auto} opcoes={autos} muda={auto => muda({ auto, ...(auto && !v.unid && { unid: AUTOS[auto].unid }) })} />
          <p className="mt-1.5 text-[14.5px] text-ink2">{v.auto ? `Vale ${AUTOS[v.auto].diz}. Você ainda pode marcar à mão.` : 'Sem escolha, você marca à mão com um toque.'}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Rotulo t="Quanto por dia, se contar">
            <input className="campo tabular-nums" inputMode="decimal" maxLength={8} value={quanto} onChange={e => poeQuanto(e.target.value)} />
          </Rotulo>
          <Rotulo t="De quê">
            <input className="campo" maxLength={20} value={v.unid ?? ''} onChange={e => muda({ unid: e.target.value })} />
          </Rotulo>
        </div>
        {metas.length > 0 && (
          <Rotulo t="Ajuda na meta">
            <select className="campo" value={metas.some(m => m.id === v.meta) ? v.meta : ''} onChange={e => muda({ meta: e.target.value || undefined })}>
              <option value="">Nenhuma</option>
              {metas.map(m => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
          </Rotulo>
        )}
        <Rotulo t="Observações">
          <textarea className="campo" rows={2} maxLength={2000} value={v.notas ?? ''} onChange={e => muda({ notas: e.target.value })} />
        </Rotulo>
        <footer className="flex justify-end">
          <Botao type="submit" jeito="cheio">
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

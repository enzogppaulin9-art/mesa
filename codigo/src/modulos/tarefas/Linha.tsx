import { Check, Repeat } from 'lucide-react'
import { fazer } from '../../app/avisos'
import { diaRelativo, horaFalada, type Dia } from '../../dados/datas'
import type { Tarefa } from '../../dados/esquema'
import type { Materia } from '../../elo/caderno'
import { repeteFalado } from '../../motor/repete'
import { Ponto } from '../../ui/ui'
import { concluir, reabrir } from './acoes'

export function Linha({ t, hoje, mats, abre, semDia }: { t: Tarefa; hoje: Dia; mats: Materia[]; abre: (t: Tarefa) => void; semDia?: boolean }) {
  const feita = t.estado === 'feita'
  const atrasada = !feita && !!t.vence && t.vence < hoje
  const m = mats.find(m => m.id === t.mat)
  const dados = [
    t.vence && (!semDia || atrasada) && <span className={atrasada ? 'font-semibold text-alerta' : ''}>{diaRelativo(t.vence, hoje)}</span>,
    t.hora && <span>{horaFalada(t.hora)}</span>,
    t.repete && (
      <span className="inline-flex items-center gap-1">
        <Repeat size={13} aria-hidden />
        {repeteFalado(t.repete)}
      </span>
    ),
    m && (
      <span className="inline-flex max-w-full items-center gap-1.5">
        <Ponto cor={m.cor} />
        <span className="min-w-0 wrap-anywhere">{m.nome}</span>
      </span>
    ),
  ].filter(Boolean)
  return (
    <li className="flex items-start gap-1 border-b border-linha last:border-0">
      <button
        type="button"
        role="checkbox"
        aria-checked={feita}
        aria-label={`Concluir ${t.titulo}`}
        onClick={() => fazer(feita ? reabrir(t) : concluir(t, hoje), feita ? 'Tarefa reaberta.' : 'Concluída.')}
        className="group -ml-2.5 grid size-12 flex-none place-items-center"
      >
        <span className={`grid size-[23px] place-items-center rounded-[7px] border-2 ${feita ? 'border-acento bg-acento text-sobre' : 'border-ink2 text-transparent group-hover:border-tinta group-hover:text-tinta'}`}>
          <Check size={15} strokeWidth={3.2} aria-hidden />
        </span>
      </button>
      <button type="button" onClick={() => abre(t)} className="min-h-12 min-w-0 flex-1 py-[11px] text-left">
        <span className={`block leading-snug wrap-anywhere ${feita ? 'text-ink2 line-through' : ''}`}>{t.titulo}</span>
        {dados.length > 0 && (
          <span className="mt-0.5 flex flex-wrap gap-x-3 text-[14.5px] text-ink2">
            {dados.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </span>
        )}
      </button>
    </li>
  )
}

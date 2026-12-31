import type { Dia } from '../../dados/datas'
import { NOME_FASE } from './nomes'
import type { Andamento, Fase, Meta } from './medidas'
import { resumo, ritmo } from './medidas'

/** A barra do progresso. O risco marca onde a meta deveria estar hoje */
export function Barra({ m, a, hoje, grande = false }: { m: Meta; a: Andamento; hoje: Dia; grande?: boolean }) {
  const limite = m.medida === 'gasto'
  const p = Math.min(1, a.pct)
  const t = (+new Date(hoje) - +new Date(a.ini)) / (+new Date(a.fim) - +new Date(a.ini) + 864e5)
  const marca = m.estado === 'ativa' && (limite || a.pct < 1) && t > 0.02 && t < 0.98 && !a.erro
  return (
    <span className={`relative block w-full overflow-hidden rounded-full bg-forte ${grande ? 'h-4' : 'h-2.5'}`}>
      <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${p * 100}%`, minWidth: p > 0 ? 6 : 0, background: limite && a.pct > 1 ? 'var(--alerta)' : 'var(--acento)' }} />
      {marca && <i aria-hidden className="absolute inset-y-0 w-[3px] bg-ink ring-1 ring-papel" style={{ left: `calc(${t * 100}% - 1px)` }} />}
    </span>
  )
}
/** O estado em palavras. Só aparece quando pede alguma coisa */
export function Etiqueta({ f }: { f: Fase }) {
  const t = NOME_FASE[f]
  if (!t) return null
  return <span className={`inline-block flex-none rounded-lg px-2 py-0.5 text-[14px] font-semibold ${f === 'chegou' || f === 'feita' || f === 'batida' ? 'bg-acento text-sobre' : f === 'passou' || f === 'parada' || f === 'estourou' ? 'bg-marca' : 'bg-suave text-ink2'}`}>{t}</span>
}
export const pctFalado = (m: Meta, a: Andamento) => `${Math.floor(Math.min(m.medida === 'gasto' ? 9.99 : 1, a.pct) * 100 + 1e-6)}%`

export function LinhaMeta({ m, a, f, hoje, parada }: { m: Meta; a: Andamento; f: Fase; hoje: Dia; parada?: number }) {
  const r = f === 'ativa' ? ritmo(m, a, hoje) : null
  return (
    <a href={'#/metas/' + m.id} className="-mx-2 block rounded-xl px-2 py-3 hover:bg-suave">
      <span className="mb-1.5 flex items-start justify-between gap-3">
        <span className="min-w-0 font-semibold wrap-anywhere">{m.nome}</span>
        <Etiqueta f={f} />
      </span>
      <Barra m={m} a={a} hoje={hoje} />
      <span className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-[14.5px]">
        <span className="min-w-0 wrap-anywhere tabular-nums">{resumo(m, a)}</span>
        <span className="text-ink2 tabular-nums">{f === 'parada' ? `sem andar há ${parada} dias` : r?.atras ? (m.medida === 'gasto' ? 'gasto rápido demais' : 'atrás do ritmo') : pctFalado(m, a)}</span>
      </span>
    </a>
  )
}

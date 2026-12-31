import { Check, Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { aviso, fazer } from '../../app/avisos'
import { dataDe, dataFalada, diaRelativo, semanaLonga, type Dia } from '../../dados/datas'
import { gravar } from '../../dados/gravar'
import { Botao, Dialogo, Rotulo } from '../../ui/ui'
import { garantir } from '../nucleo/modulo'
import { AUTOS, aMao, bateu, descansa, esperado, marcar, type Habito } from './contas'
import type { TudoHabitos } from './usar'

export const num = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
export const poeMarca = async (h: Habito, d: Dia, n: number, x: TudoHabitos) => {
  await garantir('habitos')
  return fazer(gravar(marcar(h, d, n, x.marcas)))
}
/** O que falta anotar à mão para o dia contar como feito */
export const paraBater = (h: Habito, d: Dia, x: TudoHabitos) => {
  const mao = aMao(h, d, x.marcas)
  const tudo = x.R.get(h.id)?.get(d) ?? 0
  return Math.max(1, h.quanto - (tudo - mao))
}
export const parcial = (h: Habito, d: Dia, x: TudoHabitos) => `${num(x.R.get(h.id)?.get(d) ?? 0)} de ${num(h.quanto)}${h.unid ? ' ' + h.unid : ''}`

/** Um dia de um hábito: tocar marca ou desmarca. Com quantidade, abre quanto foi */
export function Quadrado({ h, d, hoje, x, quanto }: { h: Habito; d: Dia; hoje: Dia; x: TudoHabitos; quanto: (d: Dia) => void }) {
  const F = x.R.get(h.id)!
  const sim = bateu(h, F, d)
  const n = F.get(d) ?? 0
  const mao = aMao(h, d, x.marcas)
  const pausa = descansa(h, x.G, d)
  const futuro = d > hoje
  const falta = !sim && !futuro && d !== hoje && h.jeito !== 'vezes' && esperado(h, x.G, d)
  const diz = `${h.nome}, ${dataFalada(d)}: ${sim ? 'feito' : pausa ? 'descanso' : n ? parcial(h, d, x) : 'não feito'}`
  return (
    <button
      type="button"
      disabled={futuro}
      aria-pressed={sim}
      aria-label={diz}
      title={diz}
      onClick={() => {
        if (h.quanto) return quanto(d)
        // Feito por outro lugar: aqui não há o que desmarcar
        if (sim && !mao) return aviso(`Veio sozinho: ${AUTOS[h.auto!].diz}.`)
        poeMarca(h, d, sim ? 0 : 1, x)
      }}
      className={`grid min-h-13 min-w-0 content-center justify-items-center gap-0.5 rounded-xl text-[14px] leading-none disabled:opacity-45 ${
        sim ? 'bg-acento font-bold text-sobre' : pausa ? 'border-2 border-dashed border-linha text-ink2' : n ? 'bg-forte font-semibold' : falta ? 'bg-suave text-ink2 ring-1 ring-linha ring-inset' : 'bg-suave text-ink2 hover:bg-forte'
      } ${d === hoje && !sim ? 'ring-2! ring-tinta! ring-inset' : ''}`}
    >
      <span>{semanaLonga(d).slice(0, 3)}</span>
      {sim ? <Check size={18} strokeWidth={3} aria-hidden /> : <span className="text-[16px] font-semibold tabular-nums">{dataDe(d).getDate()}</span>}
    </button>
  )
}

export function Quanto({ h, d, hoje, x, aoFechar }: { h: Habito; d: Dia; hoje: Dia; x: TudoHabitos; aoFechar: () => void }) {
  const mao = aMao(h, d, x.marcas)
  const fora = (x.R.get(h.id)?.get(d) ?? 0) - mao
  const [t, poe] = useState(mao ? String(mao).replace('.', ',') : '')
  const n = Math.max(0, parseFloat(t.replace(',', '.')) || 0)
  const passo = h.quanto >= 60 ? 10 : h.quanto >= 20 ? 5 : 1
  const muda = (k: number) => poe(num(Math.max(0, Math.round((n + k) * 100) / 100)).replaceAll('.', ''))
  const guarda = async (v: number) => (await poeMarca(h, d, v, x)) && aoFechar()
  return (
    <Dialogo titulo={`${h.nome}, ${diaRelativo(d, hoje)}`} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={e => {
          e.preventDefault()
          guarda(n)
        }}
      >
        <div className="flex items-end gap-2">
          <Botao aria-label={`Menos ${passo}`} className="min-w-13 px-0!" onClick={() => muda(-passo)}>
            <Minus size={22} aria-hidden />
          </Botao>
          <div className="flex-1">
            <Rotulo t={`Quanto${h.unid ? ` (${h.unid})` : ''}`}>
              <input data-foco className="campo text-center text-2xl! font-bold tabular-nums" inputMode="decimal" maxLength={8} placeholder="0" value={t} onChange={e => poe(e.target.value)} />
            </Rotulo>
          </div>
          <Botao aria-label={`Mais ${passo}`} className="min-w-13 px-0!" onClick={() => muda(passo)}>
            <Plus size={22} aria-hidden />
          </Botao>
        </div>
        <p className="text-ink2">
          O combinado é {num(h.quanto)}
          {h.unid && ' ' + h.unid} por dia.
          {fora > 0 && ` ${num(fora)} já ${fora === 1 ? 'veio' : 'vieram'} sozinho: ${AUTOS[h.auto!].diz}.`}
        </p>
        <footer className="flex flex-wrap justify-end gap-2">
          <Botao onClick={() => guarda(paraBater(h, d, x))}>Fiz tudo</Botao>
          <Botao type="submit" jeito="cheio">
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

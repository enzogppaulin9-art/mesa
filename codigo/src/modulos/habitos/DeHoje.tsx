import { Check, ChevronRight, Plus, Repeat2 } from 'lucide-react'
import { useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { aviso } from '../../app/avisos'
import { ir } from '../../app/rota'
import { segunda } from '../../dados/datas'
import { Botao, Medida, SoIcone } from '../../ui/ui'
import { AUTOS, aMao, bateu, deHoje, semanaDe, sequencia, type Habito } from './contas'
import { num, paraBater, parcial, poeMarca, Quanto } from './Marcar'
import { useHabitos } from './usar'

/** O quadro dos hábitos no Hoje, largo: quantos já foram, a barra e cada um para marcar ali mesmo. Sem nenhum, convida a criar */
export function HabitosDeHoje() {
  const hoje = useHoje()
  const x = useHabitos()
  const [abre, poe] = useState<Habito | null>(null)
  if (!x) return null
  const L = deHoje(x, hoje)
  const feitos = L.filter(h => bateu(h, x.R.get(h.id)!, hoje)).length
  return (
    <section aria-label="Hábitos" className="vidro @container mb-4 px-4 pt-3 pb-3.5 md:mb-5 md:px-5">
      <header className="flex min-h-11 items-center gap-2">
        <a href="#/habitos" className="-m-1 flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full p-1 hover:bg-suave">
          <span aria-hidden className="hidden size-9 flex-none @min-[290px]:grid place-items-center rounded-full bg-suave text-tinta">
            <Repeat2 size={18} />
          </span>
          <h2 className="min-w-0 truncate text-xl font-bold">Hábitos</h2>
          <ChevronRight size={18} aria-hidden className="hidden flex-none text-ink2 @min-[270px]:block" />
        </a>
        {L.length > 0 && (
          <p className="flex-none font-tit text-2xl leading-none font-extrabold tabular-nums">
            {feitos} <span className="font-sans text-[15px] font-semibold text-ink2">de {L.length} hoje</span>
          </p>
        )}
        <SoIcone rotulo="Novo hábito" className="bg-suave text-tinta!" onClick={() => ir('habitos/novo')}>
          <Plus size={20} aria-hidden />
        </SoIcone>
      </header>
      {L.length > 0 && <Medida parte={feitos / L.length} rotulo="Hábitos feitos hoje" className="mt-2.5" />}
      {!L.length && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="flex-[1_1_200px] text-ink2">{x.H.length ? 'Nenhum hábito para hoje.' : 'Crie um hábito e marque por aqui, todo dia.'}</p>
          {!x.H.length && <Botao onClick={() => ir('habitos')}>Criar</Botao>}
        </div>
      )}
      <ul className="mt-1 grid @min-[560px]:grid-cols-2 @min-[560px]:gap-x-6">
        {L.map(h => {
          const F = x.R.get(h.id)!
          const sim = bateu(h, F, hoje)
          const q = sequencia(h, F, x.G, hoje)
          const s = h.jeito === 'vezes' ? semanaDe(h, F, x.G, segunda(hoje)) : null
          const mao = aMao(h, hoje, x.marcas)
          const passo = h.quanto >= 60 ? 10 : h.quanto >= 20 ? 5 : 1
          const sub = [
            h.quanto > 0 && parcial(h, hoje, x),
            s && `${s.fez} de ${s.alvo} nesta semana`,
            q.agora > 1 && `${q.agora} ${q.un === 'dia' ? 'dias' : 'semanas'} seguidos`.replace('semanas seguidos', 'semanas seguidas'),
            h.auto && !sim && !mao && `marca sozinho por ${AUTOS[h.auto].nome}`,
          ].filter(Boolean)
          return (
            <li key={h.id} className="flex min-h-13 min-w-0 items-center gap-2.5 border-b border-linha py-1 last:border-0 @min-[560px]:nth-last-2:odd:border-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={sim}
                aria-label={h.nome}
                onClick={() => (sim && !mao ? aviso(`Veio sozinho: ${AUTOS[h.auto!].diz}.`) : poeMarca(h, hoje, sim ? 0 : paraBater(h, hoje, x), x))}
                className="-ml-1.5 grid size-11 flex-none place-items-center"
              >
                <span className={`grid size-7 place-items-center rounded-full border-2 ${sim ? 'border-acento bg-acento text-sobre' : 'border-ink2'}`}>{sim && <Check size={18} strokeWidth={3} aria-hidden />}</span>
              </button>
              <button type="button" onClick={() => ir('habitos/' + h.id)} className="min-h-11 min-w-0 flex-1 text-left">
                <span className={`block wrap-anywhere ${sim ? 'text-ink2' : 'font-semibold'}`}>{h.nome}</span>
                {sub.length > 0 && <span className="block text-[14.5px] text-ink2">{sub.join(', ')}</span>}
              </button>
              {h.quanto > 1 && !sim && (
                <>
                  <SoIcone rotulo={`Mais ${num(passo)}${h.unid ? ' ' + h.unid : ''} em ${h.nome}`} className="bg-suave text-tinta!" onClick={() => poeMarca(h, hoje, mao + passo, x)}>
                    <Plus size={20} aria-hidden />
                  </SoIcone>
                  <Botao className="px-3!" onClick={() => poe(h)}>
                    Quanto
                  </Botao>
                </>
              )}
            </li>
          )
        })}
      </ul>
      {abre && <Quanto h={abre} d={hoje} hoje={hoje} x={x} aoFechar={() => poe(null)} />}
    </section>
  )
}

import { Check, Plus } from 'lucide-react'
import { useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { aviso } from '../../app/avisos'
import { ir } from '../../app/rota'
import { segunda } from '../../dados/datas'
import { Bloco, Botao, SoIcone } from '../../ui/ui'
import { AUTOS, aMao, bateu, descansa, esperado, semanaDe, sequencia, type Habito } from './contas'
import { num, paraBater, parcial, poeMarca, Quanto } from './Marcar'
import { useHabitos } from './usar'

/** Os hábitos de hoje, na tela Hoje. Some quando não há nenhum para o dia */
export function HabitosDeHoje() {
  const hoje = useHoje()
  const x = useHabitos()
  const [abre, poe] = useState<Habito | null>(null)
  if (!x) return null
  const L = x.H.filter(h => {
    const F = x.R.get(h.id)!
    if (bateu(h, F, hoje)) return true
    if (h.jeito !== 'vezes') return esperado(h, x.G, hoje)
    const s = semanaDe(h, F, x.G, segunda(hoje))
    return hoje >= h.ini && !descansa(h, x.G, hoje) && s.fez < s.alvo
  })
  if (!L.length) return null
  const feitos = L.filter(h => bateu(h, x.R.get(h.id)!, hoje)).length
  return (
    <Bloco titulo={feitos === L.length ? 'Hábitos, tudo feito' : `Hábitos, ${feitos} de ${L.length}`} acao={<Botao jeito="texto" onClick={() => ir('habitos')}>Ver a semana</Botao>}>
      <ul>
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
            <li key={h.id} className="flex min-h-14 items-center gap-3 border-b border-linha py-1.5 last:border-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={sim}
                aria-label={h.nome}
                onClick={() => (sim && !mao ? aviso(`Veio sozinho: ${AUTOS[h.auto!].diz}.`) : poeMarca(h, hoje, sim ? 0 : paraBater(h, hoje, x), x))}
                className="-ml-1.5 grid size-11 flex-none place-items-center"
              >
                <span className={`grid size-7 place-items-center rounded-lg border-2 ${sim ? 'border-azul bg-azul text-white' : 'border-ink2'}`}>{sim && <Check size={18} strokeWidth={3} aria-hidden />}</span>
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
    </Bloco>
  )
}

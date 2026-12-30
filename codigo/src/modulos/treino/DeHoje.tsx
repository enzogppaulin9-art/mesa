import { useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { ir } from '../../app/rota'
import type { Linha } from '../../dados/esquema'
import { Bloco, Botao } from '../../ui/ui'
import { numeroDe } from '../nucleo/modulo'
import { Choque, nomeCheio } from './Choque'
import { Corrida } from './Corrida'
import { choques, doDia, estadoDe, tipoDe } from './plano'
import { useAgora, useTreinos } from './usar'

/** O treino do dia, na tela Hoje. Não aparece para quem ainda não montou a semana */
export function TreinoDeHoje() {
  const hoje = useHoje()
  const x = useTreinos()
  const agora = useAgora()
  const [corre, poe] = useState<Linha | null>(null)
  if (!x) return null
  const L = doDia(x.T, hoje).filter(l => estadoDe(l) !== 'pulado')
  const ruim = choques(x.T, hoje, x.aj.ignora)[0] === hoje
  if (!L.length) return null
  return (
    <Bloco titulo="Treino" acao={<Botao jeito="texto" onClick={() => ir('treino')}>Ver a semana</Botao>}>
      {ruim && <Choque d={hoje} T={x.T} aj={x.aj} hoje={hoje} />}
      <ul>
        {L.map(l => {
          const feito = estadoDe(l) === 'feito'
          const min = numeroDe(l.v.min)
          const t = tipoDe(l)
          return (
            <li key={l.id} className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 border-b border-linha py-1.5 last:border-0">
              <span className="min-w-0">
                <span className={feito ? 'text-ink2' : 'font-semibold'}>{nomeCheio(t)}</span>
                {feito && <span className="text-ink2">, feito{min ? ` em ${min} min` : ''}</span>}
              </span>
              {!feito &&
                (t === 'corrida' ? (
                  <Botao onClick={() => poe(l)}>Registrar</Botao>
                ) : t === 'outro' ? null : (
                  <Botao onClick={() => ir('treino/fazer-' + l.id)}>{agora?.id === l.id ? 'Continuar' : 'Começar'}</Botao>
                ))}
            </li>
          )
        })}
      </ul>
      {corre && <Corrida l={corre} dia={hoje} aoFechar={() => poe(null)} />}
    </Bloco>
  )
}

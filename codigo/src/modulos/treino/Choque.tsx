import { fazer } from '../../app/avisos'
import { dataDe, diaRelativo, semanaLonga, type Dia } from '../../dados/datas'
import type { Linha } from '../../dados/esquema'
import { Botao } from '../../ui/ui'
import { poeAjuste } from '../nucleo/modulo'
import { choca, diaLivre, estadoDe, FOCO, mover, NOME, tipoDe, type AjusteTreino, type Tipo } from './plano'

export const nomeCheio = (t: Tipo) => (FOCO[t] ? `${NOME[t]}, ${FOCO[t].toLowerCase()}` : NOME[t])
export const quando = (d: Dia, hoje: Dia) => {
  const r = diaRelativo(d, hoje)
  return ['hoje', 'amanhã', 'ontem'].includes(r) ? r : `${semanaLonga(d).replace('-feira', '')}, ${dataDe(d).getDate()} de ${new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(dataDe(d))}`
}

/** Dia B no mesmo dia de uma corrida: avisa e oferece o dia livre mais perto */
export function Choque({ d, T, aj, hoje }: { d: Dia; T: Linha[]; aj: AjusteTreino; hoje: Dia }) {
  const c = choca(T, d)!
  // Muda o que ainda não foi feito; se os dois faltam, muda o Dia B
  const l = estadoDe(c.b) === 'planejado' ? c.b : c.corrida
  const para = diaLivre(T, d, tipoDe(l), hoje)
  return (
    <div role="alert" className="mb-5 rounded-2xl bg-marca px-4 py-3">
      <p>
        <b className="font-semibold">Dia B e corrida caem no mesmo dia</b>, {quando(d, hoje)}. As pernas ficam sem descanso.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {para && (
          <Botao jeito="pes" onClick={() => fazer(mover(l, para), `${NOME[tipoDe(l)]} passou para ${quando(para, hoje)}.`)}>
            Passar {tipoDe(l) === 'b' ? 'o Dia B' : 'a corrida'} para {quando(para, hoje)}
          </Botao>
        )}
        <Botao className="bg-transparent! underline underline-offset-4" onClick={() => fazer(poeAjuste('treino', { ...aj, ignora: [...(aj.ignora ?? []).filter(x => x >= hoje), d] }))}>
          Deixar assim
        </Botao>
      </div>
    </div>
  )
}

import { hojeISO, type Dia } from '../../dados/datas'
import type { Tarefa } from '../../dados/esquema'
import { Destaque } from '../../ui/ui'
import { bateu, deHoje } from '../habitos/contas'
import { useHabitos } from '../habitos/usar'
import { doDia, estadoDe } from '../treino/plano'
import { useTreinos } from '../treino/usar'

/** O dia em um número só: tarefas de hoje e atrasadas, hábitos e treino que ainda faltam */
export function Resto({ T, hoje }: { T: Tarefa[]; hoje: Dia }) {
  const h = useHabitos()
  const t = useTreinos()
  const falta = T.filter(t => t.estado === 'aberta' && t.vence && t.vence <= hoje).length
  const fez = T.filter(t => t.estado === 'feita' && t.feitaEm && hojeISO(t.feitaEm) === hoje).length
  const H = h ? deHoje(h, hoje) : []
  const hFez = H.filter(x => bateu(x, h!.R.get(x.id)!, hoje)).length
  const W = t ? doDia(t.T, hoje).filter(l => estadoDe(l) !== 'pulado') : []
  const wFez = W.filter(l => estadoDe(l) === 'feito').length
  const total = falta + fez + H.length + W.length
  const feitos = fez + hFez + wFez
  if (!total) return null
  const resta = total - feitos
  return <Destaque className="pt-1" n={resta} diz={!resta ? 'Tudo feito por hoje' : `${resta === 1 ? 'coisa' : 'coisas'} para hoje`} parte={feitos / total} sobre={`${feitos} de ${total} feitas hoje`} />
}

import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { useHoje } from '../../app/aparelho'
import { useFechado } from '../../app/tranca'
import { bd } from '../../dados/banco'
import { somaDias, type Dia } from '../../dados/datas'
import type { Valor } from '../../dados/esquema'
import { gravar } from '../../dados/gravar'
import { useCaderno } from '../../elo/caderno'
import { useMetas, type TudoMetas } from '../metas/usar'
import { useFolhas } from '../nucleo/ganchos'
import { celulas, garantir, linhasDe, novaLinhaDe } from '../nucleo/modulo'
import { idSemana, type Dados } from './contas'

const BASES = ['m-treinos', 'm-corridas', 'm-focos', 'm-praticas', 'm-musicas', 'm-semanas']
export function useDados(): (Dados & { x: TudoMetas }) | null {
  const hoje = useHoje()
  const semDinheiro = useFechado('dinheiro')
  const estudo = useCaderno()?.estudo
  const x = useMetas()
  const F = useFolhas(semDinheiro ? BASES : [...BASES, 'm-dinheiro'])
  const tarefas = useLiveQuery(async () => (await bd.tarefas.toArray()).filter(t => !t.lixo), [])
  return useMemo(() => (x && F && tarefas ? { hoje, L: F.L, tarefas, habitos: x.fonte.habitos, metas: x.M.filter(m => !x.A.get(m.id)!.trancada), estudo, semDinheiro, x } : null), [x, F, tarefas, estudo, semDinheiro, hoje])
}
/** Guarda um pedaço da revisão. A linha nasce no primeiro campo escrito */
export async function guardarSemana(seg: Dia, v: Record<string, Valor | undefined>) {
  await garantir('semana')
  const id = idSemana(seg)
  const ha = (await linhasDe('m-semanas')).some(l => l.id === id)
  if (!ha && Object.values(v).every(x => x === undefined)) return async () => {}
  return gravar([ha ? celulas(id, v) : novaLinhaDe('m-semanas', { data: seg, ...v }, id)])
}
/** Próxima segunda depois da semana revista, ou hoje se ela já passou */
export const depoisDe = (seg: Dia, hoje: Dia) => (somaDias(seg, 7) > hoje ? somaDias(seg, 7) : hoje)

import { ChevronRight, Inbox, Settings, Trash2, Upload } from 'lucide-react'
import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Cabeca } from '../../app/Cabeca'
import { bd } from '../../dados/banco'
import { DO_PAINEL, ICONE_MODULO, NOMES_MODULO, useModulos } from '../nucleo/telas'

const DIZ = { treino: 'Semana, treinos e corrida', musicas: 'Repertório e sorteio do que tocar', dinheiro: 'Entradas e saídas do mês', foco: 'Cronômetro e horas por matéria', habitos: 'Sequência, descanso e constância', metas: 'Do ano até a semana', semana: 'Revisão em cinco passos e gráficos', atendimentos: 'Agenda, clientes e serviços', psicologa: 'Reflexões, recordações e sessões' }

/** No celular, o que não cabe na barra de baixo */
export function Mais() {
  const M = useModulos().filter(m => !DO_PAINEL.includes(m))
  const n = useLiveQuery(async () => (await bd.entrada.toArray()).filter(e => !e.lixo).length, [])
  const item = (h: string, nome: string, diz: string, icone: ReactNode) => (
    <li key={h}>
      <a href={'#/' + h} className="-mx-2 flex min-h-16 items-center gap-3.5 rounded-2xl px-2 py-2 hover:bg-suave">
        <span className="grid size-11 flex-none place-items-center rounded-full bg-suave text-tinta">{icone}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-semibold">{nome}</span>
          <span className="block text-ink2">{diz}</span>
        </span>
        <ChevronRight size={20} aria-hidden className="flex-none text-ink2" />
      </a>
    </li>
  )
  return (
    <>
      <Cabeca titulo="Mais" />
      <ul className="vidro max-w-2xl px-4 py-1.5">
        {M.map(m => {
          const I = ICONE_MODULO[m]
          return item(m, NOMES_MODULO[m], DIZ[m], <I size={21} aria-hidden />)
        })}
        {item('entrada', 'Entrada', n ? `${n} ${n === 1 ? 'item guardado' : 'itens guardados'} para organizar` : 'Notas, ideias e o que falta organizar', <Inbox size={21} aria-hidden />)}
        {item('importar', 'Importar', 'Planilhas, textos e o que o Claude preparou', <Upload size={21} aria-hidden />)}
        {item('lixeira', 'Lixeira', 'O que foi excluído nos últimos 30 dias', <Trash2 size={21} aria-hidden />)}
        {item('ajustes', 'Ajustes', 'Tema, backup e versão', <Settings size={21} aria-hidden />)}
      </ul>
    </>
  )
}

import { useLiveQuery } from 'dexie-react-hooks'
import { useHoje } from '../../app/aparelho'
import { ir } from '../../app/rota'
import { bd } from '../../dados/banco'
import { Botao } from '../../ui/ui'
import { useAjuste } from '../nucleo/ganchos'
import { poeAjuste } from '../nucleo/modulo'
import { convida, idSemana, semanaDaVez } from './contas'
import { nomeDaVez } from './nomes'

const NADA: { pulou?: string } = {}
/** Do sábado até a terça, o convite para rever a semana */
export function ConviteDaSemana() {
  const hoje = useHoje()
  const seg = semanaDaVez(hoje)
  const aj = useAjuste('semana', NADA)
  const ha = useLiveQuery(async () => {
    const l = await bd.linhas.get(idSemana(seg))
    if (l && !l.lixo && l.v.feita) return 'feita'
    // Quem começou a usar agora ainda não tem semana para rever
    const T = await bd.tarefas.orderBy('id').limit(1).count()
    const velho = (await bd.linhas.limit(1).count()) + T
    return velho ? (l && !l.lixo ? 'comecou' : 'pronta') : 'vazia'
  }, [seg])
  if (!convida(hoje) || !aj || aj.pulou === seg || !ha || ha === 'feita' || ha === 'vazia') return null
  return (
    <section className="vidro mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 pr-3 pl-4 md:mb-5 md:py-3">
      <div>
        <h2 className="text-[17px] font-bold md:text-xl">Rever {nomeDaVez(seg, hoje)}</h2>
        <p className="text-ink2 max-md:sr-only">Cinco passos, uns cinco minutos.</p>
      </div>
      <p className="flex gap-2">
        <Botao jeito="cheio" className="max-md:min-h-10" onClick={() => ir(`semana/rever-${seg}/1`)}>
          {ha === 'comecou' ? 'Continuar' : 'Começar'}
        </Botao>
        <Botao jeito="texto" onClick={() => poeAjuste('semana', { pulou: seg })}>
          Pular
        </Botao>
      </p>
    </section>
  )
}

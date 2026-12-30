import { useHoje } from '../../app/aparelho'
import { ir } from '../../app/rota'
import { Bloco, Botao } from '../../ui/ui'
import { LinhaMeta } from './Barra'
import { diasParada, type Fase } from './medidas'
import { useMetas } from './usar'

const PESO: Partial<Record<Fase, number>> = { chegou: 0, passou: 1, estourou: 1, parada: 2, ativa: 3, batida: 4 }
/** Até quatro metas na tela Hoje: primeiro as que pedem algo, depois as que vencem antes */
export function MetasDeHoje() {
  const hoje = useHoje()
  const x = useMetas()
  if (!x) return null
  const L = x.M.filter(m => x.F.get(m.id)! in PESO && !x.A.get(m.id)!.trancada).sort((a, b) => PESO[x.F.get(a.id)!]! - PESO[x.F.get(b.id)!]! || (x.A.get(a.id)!.fim < x.A.get(b.id)!.fim ? -1 : 1))
  if (!L.length) return null
  return (
    <Bloco titulo="Metas" acao={<Botao jeito="texto" onClick={() => ir('metas')}>{L.length > 4 ? `Ver as ${L.length}` : 'Ver todas'}</Botao>}>
      {L.slice(0, 4).map(m => (
        <LinhaMeta key={m.id} m={m} a={x.A.get(m.id)!} f={x.F.get(m.id)!} hoje={hoje} parada={diasParada(x.A.get(m.id)!, m, hoje, x.criada.get(m.id))} />
      ))}
    </Bloco>
  )
}

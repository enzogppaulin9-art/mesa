import { Lock, PencilLine } from 'lucide-react'
import { useHoje } from '../../app/aparelho'
import { ir } from '../../app/rota'
import { useFechado } from '../../app/tranca'
import { dataCurta, diaRelativo, horaFalada, maiuscula } from '../../dados/datas'
import { Botao } from '../../ui/ui'
import { pequeno, Quadro, Redondo } from '../painel/Quadros'
import { paraLevar, proxima } from './contas'
import { novaReflexao, useTudo } from './usar'

/** No Painel, só o que não conta nada a quem estiver por perto: datas e quantidades */
export function NoPainel({ B }: { B: Map<string, unknown> }) {
  const hoje = useHoje()
  const fechada = useFechado('psicologa')
  const x = useTudo()
  if (fechada)
    return (
      <Quadro m="psicologa">
        <p className="mt-1 mb-2.5 text-ink2">Escondida pelo PIN.</p>
        <Botao className={`mt-auto ${pequeno}`} onClick={() => ir('psicologa')}>
          <Lock size={15} aria-hidden /> Abrir
        </Botao>
      </Quadro>
    )
  if (B.has('m-blocos') && !x) return <Quadro m="psicologa">{null}</Quadro>
  const ultima = x?.R.find(r => r.data <= hoje && r.B.some(b => b.texto.trim()))
  const levar = x ? paraLevar(x).length : 0
  const prox = x && proxima(x, hoje)
  const linhas = [
    prox && (['Sessão', `${maiuscula(diaRelativo(prox.data, hoje))}${prox.hora ? `, ${horaFalada(prox.hora)}` : ''}`, 'psicologa/sessoes'] as const),
    levar > 0 && (['Para levar', `${levar} ${levar === 1 ? 'assunto' : 'assuntos'}`, 'psicologa/sessoes'] as const),
    ultima && (['Última reflexão', ultima.data === hoje ? 'Hoje' : maiuscula(diaRelativo(ultima.data, hoje) || dataCurta(ultima.data)), 'psicologa/r-' + ultima.id] as const),
  ].filter(l => !!l)
  return (
    <Quadro
      m="psicologa"
      acao={
        <Redondo cheio rotulo="Escrever uma reflexão" onClick={() => novaReflexao(hoje)}>
          <PencilLine size={16} aria-hidden />
        </Redondo>
      }
    >
      {!linhas.length ? (
        <p className="mt-1 text-ink2">Um lugar só seu: reflexões, recordações e o que levar para a sessão.</p>
      ) : (
        <ul className="mt-0.5">
          {linhas.slice(0, 2).map(([a, b, h]) => (
            <li key={a} className="border-b border-linha last:border-0">
              <a href={'#/' + h} className="block py-1">
                <span className="block text-[12.5px] text-ink2 md:text-[14px]">{a}</span>
                <span className="block truncate font-semibold">{b}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Quadro>
  )
}

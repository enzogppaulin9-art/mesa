import { Check, ChevronRight, Dices, Footprints, Lock, Plus } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { ir } from '../../app/rota'
import { useFechado } from '../../app/tranca'
import { leConf } from '../../dados/banco'
import { dataDe, dataFalada, diaDaSemana, segunda, somaDias } from '../../dados/datas'
import { curto, reais } from '../../dados/dinheiro'
import type { Linha, Modulo } from '../../dados/esquema'
import { gravar } from '../../dados/gravar'
import { Botao, Medida, SoIcone } from '../../ui/ui'
import { doMes } from '../dinheiro/contas'
import { Lancar } from '../dinheiro/Lancar'
import { bateu, deHoje } from '../habitos/contas'
import { paraBater, poeMarca } from '../habitos/Marcar'
import { useHabitos } from '../habitos/usar'
import { haQuanto, praticar, semTocar } from '../musicas/lista'
import { useLinhas } from '../nucleo/ganchos'
import { textoDe } from '../nucleo/modulo'
import { ICONE_MODULO, NOMES_MODULO } from '../nucleo/telas'
import { quando } from '../treino/Choque'
import { Corrida } from '../treino/Corrida'
import { nomeCheio } from '../treino/nomes'
import { choques, doDia, estadoDe, NOME, tipoDe, type Tipo } from '../treino/plano'
import { useAgora, useTreinos } from '../treino/usar'

/* Os quatro quadros do alto do Painel. O nome abre a tela inteira; o que se faz todo dia sai dali mesmo */
function Quadro({ m, acao, children }: { m: Modulo; acao?: ReactNode; children: ReactNode }) {
  const I = ICONE_MODULO[m]
  return (
    <section aria-label={NOMES_MODULO[m]} className="vidro @container flex min-w-0 flex-col p-3 text-[14px] leading-snug md:p-4 md:text-[15.5px]">
      <header className="mb-1 flex min-h-9 items-center gap-1">
        <a href={'#/' + m} className="-m-1 flex min-w-0 flex-1 items-center gap-2 rounded-full p-1 hover:bg-suave">
          <span aria-hidden className="hidden size-8 flex-none place-items-center rounded-full bg-suave text-tinta @min-[142px]:grid">
            <I size={16} />
          </span>
          <h2 className="min-w-0 truncate text-[16px] font-bold md:text-lg">{NOMES_MODULO[m]}</h2>
          {!acao && <ChevronRight size={17} aria-hidden className="ml-auto flex-none text-ink2" />}
        </a>
        {acao}
      </header>
      {children}
    </section>
  )
}
const pequeno = 'min-h-9! px-3! text-[14px]'
const numero = 'font-tit text-[clamp(20px,6.2vw,28px)] leading-tight font-extrabold tabular-nums wrap-anywhere'
const Redondo = ({ rotulo, cheio, onClick, children }: { rotulo: string; cheio?: boolean; onClick: () => void; children: ReactNode }) => (
  <SoIcone rotulo={rotulo} onClick={onClick} className={`relative size-8! after:absolute after:-inset-1.5 ${cheio ? 'bg-acento text-sobre! hover:brightness-110' : 'bg-suave text-tinta! hover:bg-forte'}`}>
    {children}
  </SoIcone>
)
/** A marca redonda de feito */
const Bola = ({ sim }: { sim?: boolean }) => (
  <span aria-hidden className={`grid size-5.5 flex-none place-items-center rounded-full border-[1.5px] ${sim ? 'border-acento bg-acento text-sobre' : 'border-ink2'}`}>{sim && <Check size={14} strokeWidth={3} />}</span>
)

const SIGLA: Record<Tipo, ReactNode> = { a: 'A', b: 'B', c: 'C', corrida: <Footprints size={12} />, outro: '+' }
/** A semana em sete quadradinhos e o treino de hoje, com o botão de começar */
export function Treino({ B }: { B: Map<string, unknown> }) {
  const hoje = useHoje()
  const x = useTreinos()
  const agora = useAgora()
  const [corre, poeCorre] = useState<Linha | null>(null)
  if (B.has('m-treinos') && !x) return <Quadro m="treino">{null}</Quadro>
  if (!x?.aj.semana)
    return (
      <Quadro m="treino">
        <p className="mt-1 mb-2.5">Monte a sua semana uma vez, e ela se repete.</p>
        <Botao className={`mt-auto ${pequeno}`} onClick={() => ir('treino')}>
          Montar
        </Botao>
      </Quadro>
    )
  const S = Array.from({ length: 7 }, (_, i) => somaDias(segunda(hoje), i))
  const vale = (d: string) => doDia(x.T, d).filter(l => estadoDe(l) !== 'pulado')
  const H = vale(hoje)
  const falta = H.find(l => estadoDe(l) !== 'feito')
  const prox = H.length ? undefined : Array.from({ length: 10 }, (_, i) => somaDias(hoje, i + 1)).find(d => vale(d).length)
  return (
    <Quadro m="treino">
      <ol className="mt-1 grid grid-cols-7 gap-[3px] md:max-w-64">
        {S.map(d => {
          const L = vale(d)
          const feito = L.length > 0 && L.every(l => estadoDe(l) === 'feito')
          const diz = `${dataFalada(d)}: ${L.length ? L.map(l => NOME[tipoDe(l)] + (estadoDe(l) === 'feito' ? ', feito' : '')).join(' e ') : 'descanso'}`
          return (
            <li key={d} className="grid justify-items-center gap-0.5" aria-label={diz}>
              <span aria-hidden className={`text-[11.5px] leading-4 ${d === hoje ? 'font-bold text-tinta' : 'text-ink2'}`}>
                {'DSTQQSS'[diaDaSemana(d)]}
              </span>
              <span aria-hidden className={`flex h-[19px] w-full items-center justify-center rounded-[5px] text-[11.5px] leading-none font-bold md:h-7 md:text-[13px] ${feito ? 'bg-acento text-sobre' : L.length ? 'border border-ink2/70 bg-suave' : ''} ${d === hoje ? 'outline-2 outline-offset-1 outline-tinta' : ''}`}>
                {L.length > 1 ? L.length : L[0] ? SIGLA[tipoDe(L[0])] : <i className="size-1 rounded-full bg-ink2/50" />}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="mt-2 mb-2">
        {H.length ? (
          <>
            <b className="font-semibold">{H.map(l => nomeCheio(tipoDe(l))).join(' e ')}</b>
            {falta ? '' : ', feito'}
          </>
        ) : prox ? (
          <>Hoje é descanso. {vale(prox).map(l => NOME[tipoDe(l)]).join(' e ')} {quando(prox, hoje).replace(/, \d+ de .*/, '')}.</>
        ) : (
          'Hoje é descanso.'
        )}
      </p>
      {choques(x.T, hoje, x.aj.ignora).length > 0 && (
        <a href="#/treino" className="mb-2 block rounded-lg bg-marca px-2 py-1 font-medium underline underline-offset-3">
          Dia B e corrida no mesmo dia
        </a>
      )}
      {falta &&
        tipoDe(falta) !== 'outro' &&
        (tipoDe(falta) === 'corrida' ? (
          <Botao className={`mt-auto ${pequeno}`} onClick={() => poeCorre(falta)}>
            Registrar corrida
          </Botao>
        ) : (
          <Botao jeito="cheio" className={`mt-auto ${pequeno}`} onClick={() => ir('treino/fazer-' + falta.id)}>
            {agora?.id === falta.id ? 'Continuar' : 'Começar'}
          </Botao>
        ))}
      {corre && <Corrida l={corre} dia={hoje} aoFechar={() => poeCorre(null)} />}
    </Quadro>
  )
}

/** A sessão sorteada de hoje ou, sem ela, as músicas paradas há mais tempo */
export function Musicas({ B }: { B: Map<string, unknown> }) {
  const hoje = useHoje()
  const L = useLinhas('m-musicas')
  const sessao = useLiveQuery(async () => (await leConf<{ dia: string; ids: string[] } | null>('sessao-musicas')) ?? null, [])
  if ((B.has('m-musicas') && !L) || sessao === undefined) return <Quadro m="musicas">{null}</Quadro>
  if (!L?.length)
    return (
      <Quadro m="musicas">
        <p className="mt-1 mb-2.5">Guarde o repertório e veja o que está há tempo sem tocar.</p>
        <Botao className={`mt-auto ${pequeno}`} onClick={() => ir('musicas')}>
          Adicionar
        </Botao>
      </Quadro>
    )
  const S = sessao?.dia === hoje ? sessao.ids.flatMap(id => L.find(l => l.id === id) ?? []) : []
  const M = (S.length ? S : [...L].sort((a, b) => (textoDe(a.v.ultima) < textoDe(b.v.ultima) ? -1 : textoDe(a.v.ultima) > textoDe(b.v.ultima) ? 1 : 0))).slice(0, 3)
  return (
    <Quadro
      m="musicas"
      acao={
        L.length > 3 &&
        !S.length && (
          <Redondo rotulo="Sortear o que tocar" onClick={() => ir('musicas')}>
            <Dices size={17} aria-hidden />
          </Redondo>
        )
      }
    >
      <p className="text-[13px] text-ink2">{S.length ? 'Sessão de hoje' : 'Sem tocar há tempos'}</p>
      <ul className="mt-0.5">
        {M.map(l => {
          const nome = textoDe(l.v.titulo) || 'Sem nome'
          const ja = l.v.ultima === hoje
          return (
            <li key={l.id} className="flex items-center border-b border-linha last:border-0 max-md:nth-2:border-0 max-md:nth-3:hidden">
              <a href={'#/musicas/' + l.id} className="min-w-0 flex-1 py-1">
                <span className={`block truncate font-semibold ${ja ? 'text-ink2 line-through' : ''}`}>{nome}</span>
                <span className="block truncate text-[12.5px] text-ink2 md:text-[14px]">{haQuanto(semTocar(l, hoje))}</span>
              </a>
              <button
                type="button"
                disabled={ja}
                aria-label={ja ? `${nome} já foi praticada hoje` : `Pratiquei ${nome}`}
                title="Pratiquei"
                onClick={() => fazer(gravar(praticar(l, hoje)), `${nome} praticada hoje.`)}
                className="-mr-1.5 grid size-10 flex-none place-items-center"
              >
                <Bola sim={ja} />
              </button>
            </li>
          )
        })}
      </ul>
    </Quadro>
  )
}

/** O mês em um número só, com o quanto do que entrou já saiu */
export function Dinheiro({ B }: { B: Map<string, unknown> }) {
  const hoje = useHoje()
  const fechada = useFechado('dinheiro')
  const T = useLinhas('m-dinheiro')
  const [lanca, poe] = useState(false)
  const mes = hoje.slice(0, 7)
  const m = useMemo(() => doMes(T ?? [], mes), [T, mes])
  if (fechada)
    return (
      <Quadro m="dinheiro">
        <p className="mt-1 mb-2.5 text-ink2">Escondido pelo PIN.</p>
        <Botao className={`mt-auto ${pequeno}`} onClick={() => ir('dinheiro')}>
          <Lock size={15} aria-hidden /> Abrir
        </Botao>
      </Quadro>
    )
  if (B.has('m-dinheiro') && !T) return <Quadro m="dinheiro">{null}</Quadro>
  const sobra = m.entrou - m.saiu
  const nome = new Intl.DateTimeFormat('pt-BR', { month: 'long' }).format(dataDe(hoje))
  return (
    <Quadro
      m="dinheiro"
      acao={
        <Redondo cheio rotulo="Lançar" onClick={() => poe(true)}>
          <Plus size={18} aria-hidden />
        </Redondo>
      }
    >
      {!m.entrou && !m.saiu ? (
        <p className="mt-1 text-ink2">{T?.length ? `Nada lançado em ${nome}.` : 'Lance o que entra e o que sai, e o mês aparece aqui.'}</p>
      ) : (
        <>
          <p className="text-[13px] text-ink2">{!m.entrou ? `Saiu em ${nome}` : `${sobra < 0 ? 'Faltou' : 'Sobrou'} em ${nome}`}</p>
          <p className={`${numero} ${sobra < 0 && m.entrou ? 'text-alerta' : ''}`}>{reais(m.entrou ? Math.abs(sobra) : m.saiu)}</p>
          {m.entrou > 0 && (
            <>
              <Medida parte={m.saiu / m.entrou} rotulo="Quanto do que entrou já saiu" className="mt-2" />
              <p className="mt-1.5 text-[13px] text-ink2">
                Saiu {curto(m.saiu)} de {curto(m.entrou).slice(3)}
              </p>
            </>
          )}
        </>
      )}
      {lanca && <Lancar T={T ?? []} dia={hoje} aoFechar={() => poe(false)} />}
    </Quadro>
  )
}

/** Quantos hábitos de hoje já foram, e os próximos para marcar ali mesmo */
export function Habitos() {
  const hoje = useHoje()
  const x = useHabitos()
  if (!x) return <Quadro m="habitos">{null}</Quadro>
  if (!x.H.length)
    return (
      <Quadro m="habitos">
        <p className="mt-1 mb-2.5">Crie um hábito e marque por aqui.</p>
        <Botao className={`mt-auto ${pequeno}`} onClick={() => ir('habitos')}>
          Criar
        </Botao>
      </Quadro>
    )
  const L = deHoje(x, hoje)
  if (!L.length)
    return (
      <Quadro m="habitos">
        <p className="mt-1 text-ink2">Nenhum hábito para hoje.</p>
      </Quadro>
    )
  const F = L.filter(h => !bateu(h, x.R.get(h.id)!, hoje))
  const feitos = L.length - F.length
  return (
    <Quadro m="habitos">
      <p className={numero}>
        {feitos} <span className="text-[14px] font-semibold text-ink2 md:text-[16px]">de {L.length} hoje</span>
      </p>
      <Medida parte={feitos / L.length} rotulo="Hábitos feitos hoje" className="mt-2" />
      {F.length ? (
        <ul className="mt-1.5">
          {F.slice(0, 2).map(h => (
            <li key={h.id}>
              <button type="button" role="checkbox" aria-checked={false} aria-label={h.nome} onClick={() => poeMarca(h, hoje, paraBater(h, hoje, x), x)} className="flex min-h-9 w-full items-center gap-2 text-left">
                <Bola />
                <span className="min-w-0 truncate font-medium">{h.nome}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-ink2">Tudo feito.</p>
      )}
    </Quadro>
  )
}

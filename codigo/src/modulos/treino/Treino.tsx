import { ArrowDown, ArrowUp, ChartLine, CircleCheck, CircleDashed, CircleMinus, Dumbbell, ListChecks, Plus, Settings2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { ir, trocar } from '../../app/rota'
import { dataDe, dataFalada, diaDaSemana, maiuscula, mesCurto, semanaLonga, somaDias, type Dia } from '../../dados/datas'
import type { Linha } from '../../dados/esquema'
import { excluir, gravar } from '../../dados/gravar'
import { useMotor } from '../../dados/useMotor'
import { Botao, Dialogo, Nada, Ponto, SoIcone } from '../../ui/ui'
import { useLinhas, useModulo } from '../nucleo/ganchos'
import { celulas, novaLinhaDe, numeroDe, textoDe } from '../nucleo/modulo'
import { Passador, Planilhas } from '../nucleo/pecas'
import { Ficha } from '../planilhas/Ficha'
import { DIAS_TREINO } from '../nucleo/sementes'
import { Choque, nomeCheio, quando } from './Choque'
import { Corrida } from './Corrida'
import { Evolucao } from './Evolucao'
import { Fazer } from './Fazer'
import {
  alvoFalado, choqueNaSemana, choques, chocaria, diaDe, diaLivre, doDia, estadoDe, exercicio, mover, NOME, sessoes, tipoDe, trocarSemana,
  ADIANTE, SEMANA_PADRAO, type AjusteTreino, type Semana, type Tipo,
} from './plano'
import { useAgora, useSeries, useTreinos } from './usar'

const COR = Object.fromEntries(DIAS_TREINO.map(([id, , c]) => [id, c])) as Record<Tipo, number>
export function Treino({ arg }: { arg: string }) {
  const pronto = useModulo('treino')
  const x = useTreinos()
  if (!pronto || !x) return <Cabeca titulo="Treino" />
  if (arg.startsWith('fazer-')) return <Fazer id={arg.slice(6)} T={x.T} />
  if (arg === 'evolucao') return <Evolucao T={x.T} />
  if (arg === 'exercicios') return <Exercicios />
  if (arg === 'semana' || !x.aj.semana) return <MontarSemana key={String(!!x.aj.semana)} T={x.T} aj={x.aj} />
  return <Semanal T={x.T} aj={x.aj} />
}

function Semanal({ T, aj }: { T: Linha[]; aj: AjusteTreino }) {
  const hoje = useHoje()
  const [dia, poeDia] = useState(hoje)
  const [move, poeMove] = useState<Linha | null>(null)
  const [corre, poeCorre] = useState<{ l?: Linha } | null>(null)
  const [ve, poeVe] = useState<Linha | null>(null)
  const [novo, poeNovo] = useState(false)
  const agora = useAgora()
  const seg = somaDias(dia, -((diaDaSemana(dia) + 6) % 7))
  const D = Array.from({ length: 7 }, (_, i) => somaDias(seg, i))
  const L = doDia(T, dia)
  const feitos = D.flatMap(d => doDia(T, d)).filter(l => estadoDe(l) !== 'pulado')
  const ruins = choques(T, hoje, aj.ignora)
  const naSemana = D.includes(hoje)
  // Ao voltar para a semana de hoje, o dia aberto é hoje; nas outras, a segunda
  const vai = (n: number) => {
    const s = somaDias(seg, 7 * n)
    poeDia(hoje >= s && hoje < somaDias(s, 7) ? hoje : s)
  }
  return (
    <>
      <Cabeca titulo="Treino" />
      <div className="max-w-3xl">
        {ruins.slice(0, 1).map(d => (
          <Choque key={d} d={d} T={T} aj={aj} hoje={hoje} />
        ))}
        <Passador titulo={naSemana ? 'Esta semana' : `${dataDe(seg).getDate()} ${mesCurto(seg)} a ${dataDe(D[6]!).getDate()} ${mesCurto(D[6]!)}`} antes="Semana anterior" depois="Próxima semana" vai={vai}>
          {feitos.length > 0 && (
            <span className="ml-auto flex-none text-ink2 tabular-nums">
              {feitos.filter(l => estadoDe(l) === 'feito').length} de {feitos.length}
            </span>
          )}
        </Passador>
        <ul className="vidro mb-4 grid grid-cols-7 gap-1 p-1.5 md:gap-2">
          {D.map(d => {
            const l = doDia(T, d).filter(x => estadoDe(x) !== 'pulado')
            const sim = d === dia
            return (
              <li key={d}>
                <button
                  type="button"
                  aria-pressed={sim}
                  aria-label={`${dataFalada(d)}: ${l.map(x => `${NOME[tipoDe(x)]}${estadoDe(x) === 'feito' ? ' feito' : ''}`).join(', ') || 'sem treino'}`}
                  onClick={() => poeDia(d)}
                  className={`flex min-h-24 w-full flex-col items-center gap-1 rounded-xl pt-2 pb-2 md:min-h-28 ${sim ? 'bg-forte' : 'hover:bg-suave'}`}
                >
                  <span className={`text-[14px] ${sim ? '' : 'text-ink2'}`}>{semanaLonga(d).slice(0, 3)}</span>
                  <span className={`grid size-8 place-items-center rounded-full text-lg font-bold tabular-nums ${d === hoje ? 'bg-acento text-sobre' : ''}`}>{dataDe(d).getDate()}</span>
                  <span className="flex flex-wrap items-center justify-center gap-1">
                    {l.map(x => (
                      <Sinal key={x.id} l={x} />
                    ))}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        <section aria-label={dataFalada(dia)}>
          <header className="mb-1 flex min-h-11 items-center justify-between gap-3">
            <h2 className="text-xl font-bold">{maiuscula(quando(dia, hoje))}</h2>
            <Botao onClick={() => poeNovo(true)}>
              <Plus size={18} aria-hidden /> Treino
            </Botao>
          </header>
          {L.map(l => (
            <Cartao key={l.id} l={l} hoje={hoje} agora={agora?.id === l.id} mover={() => poeMove(l)} correr={() => poeCorre({ l })} ver={() => poeVe(l)} />
          ))}
          {!L.length && <Nada>Nenhum treino neste dia.</Nada>}
        </section>
        <nav aria-label="Mais do treino" className="mt-4 flex flex-wrap gap-2">
          <Botao onClick={() => ir('treino/evolucao')}>
            <ChartLine size={18} aria-hidden /> Evolução
          </Botao>
          <Botao onClick={() => ir('treino/exercicios')}>
            <ListChecks size={18} aria-hidden /> Exercícios
          </Botao>
          <Botao onClick={() => ir('treino/semana')}>
            <Settings2 size={18} aria-hidden /> Mudar a semana
          </Botao>
        </nav>
        <Planilhas m="treino" />
      </div>
      {move && <MudarDia l={move} T={T} aoFechar={() => poeMove(null)} />}
      {corre && <Corrida l={corre.l} dia={dia > hoje ? hoje : dia} aoFechar={() => poeCorre(null)} />}
      {ve && <Feito l={ve} aoFechar={() => poeVe(null)} />}
      {novo && <NovoTreino dia={dia} T={T} correr={() => (poeNovo(false), poeCorre({}))} aoFechar={() => poeNovo(false)} />}
    </>
  )
}
/** A letra do treino na semana; feito fica cheio, planejado só com o contorno */
function Sinal({ l }: { l: Linha }) {
  const t = tipoDe(l)
  const feito = estadoDe(l) === 'feito'
  return (
    <span aria-hidden className="grid h-6 min-w-6 place-items-center rounded-md px-1 text-[13px] leading-none font-bold" style={{ boxShadow: `inset 0 0 0 2px var(--m${COR[t]})`, background: feito ? `color-mix(in oklab, var(--m${COR[t]}) 28%, transparent)` : undefined }}>
      {t === 'corrida' ? 'km' : t === 'outro' ? '+' : t.toUpperCase()}
    </span>
  )
}

function Cartao({ l, hoje, agora, mover, correr, ver }: { l: Linha; hoje: Dia; agora: boolean; mover: () => void; correr: () => void; ver: () => void }) {
  const t = tipoDe(l)
  const e = estadoDe(l)
  const extra = !l.id.startsWith('tr-') || /-[a-z]+-/.test(l.id.slice(13))
  const poe = (estado: string, diz: string) => fazer(gravar([celulas(l.id, { estado })]), diz)
  const I = e === 'feito' ? CircleCheck : e === 'pulado' ? CircleMinus : CircleDashed
  const min = numeroDe(l.v.min)
  const esforco = numeroDe(l.v.esforco)
  return (
    <article className={`vidro mb-3 p-4 ${e === 'pulado' ? 'text-ink2' : ''}`}>
      <div className="flex items-start gap-3">
        <I size={24} aria-hidden className={`mt-0.5 flex-none ${e === 'feito' ? 'text-tinta' : 'text-ink2'}`} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold">{nomeCheio(t)}</h3>
          <p className="text-ink2">
            {agora
              ? 'Em andamento'
              : e === 'feito'
                ? ['Feito', min && `${min} min`, esforco && `esforço ${esforco}`].filter(Boolean).join(', ')
                : e === 'pulado'
                  ? 'Pulado'
                  : diaDe(l) < hoje
                    ? 'Não foi feito'
                    : 'Planejado'}
            {l.v.veio ? `, veio de ${quando(textoDe(l.v.veio), hoje)}` : ''}
          </p>
          {textoDe(l.v.notas) && <p className="mt-1 wrap-anywhere whitespace-pre-line">{textoDe(l.v.notas)}</p>}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {e === 'feito' ? (
          <Botao onClick={t === 'corrida' ? correr : ver}>{t === 'corrida' ? 'Ver ou corrigir' : 'Ver o que fiz'}</Botao>
        ) : e === 'pulado' ? (
          <Botao onClick={() => poe('planejado', 'Voltou para o plano.')}>Pôr de volta</Botao>
        ) : (
          <>
            {t === 'corrida' ? (
              <Botao jeito="cheio" onClick={correr}>
                Registrar corrida
              </Botao>
            ) : t === 'outro' ? (
              <Botao jeito="cheio" onClick={ver}>
                Marcar como feito
              </Botao>
            ) : (
              <Botao jeito="cheio" onClick={() => ir('treino/fazer-' + l.id)}>
                <Dumbbell size={18} aria-hidden /> {agora ? 'Continuar' : 'Começar'}
              </Botao>
            )}
            <Botao onClick={mover}>Mudar o dia</Botao>
            {extra ? (
              <Botao jeito="risco" onClick={() => fazer(excluir('linhas', l.id), 'Treino tirado.')}>
                Tirar
              </Botao>
            ) : (
              <Botao onClick={() => poe('pulado', 'Treino pulado.')}>Pular</Botao>
            )}
          </>
        )}
      </div>
    </article>
  )
}

function MudarDia({ l, T, aoFechar }: { l: Linha; T: Linha[]; aoFechar: () => void }) {
  const hoje = useHoje()
  const t = tipoDe(l)
  const melhor = diaLivre(T, diaDe(l), t, hoje)
  const vai = async (d: Dia) => (await fazer(mover(l, d), `${NOME[t]} passou para ${quando(d, hoje)}.`)) && aoFechar()
  return (
    <Dialogo titulo={`Mudar ${NOME[t]}`} aoFechar={aoFechar}>
      {melhor && (
        <Botao jeito="cheio" className="mb-4 w-full" onClick={() => vai(melhor)}>
          {maiuscula(quando(melhor, hoje))}, o dia livre mais perto
        </Botao>
      )}
      <ul>
        {Array.from({ length: ADIANTE }, (_, i) => somaDias(hoje, i))
          .filter(d => d !== diaDe(l))
          .map(d => {
            const L = doDia(T, d).filter(x => estadoDe(x) !== 'pulado')
            const mau = chocaria(T, d, t)
            return (
              <li key={d} className="border-b border-linha last:border-0">
                <button type="button" onClick={() => vai(d)} className="flex min-h-13 w-full flex-wrap items-center justify-between gap-x-3 rounded-lg py-2 text-left hover:bg-suave">
                  <span>{maiuscula(quando(d, hoje))}</span>
                  <span className={mau ? 'font-semibold text-alerta' : 'text-ink2'}>{L.length ? `${L.map(x => NOME[tipoDe(x)]).join(' e ')}${mau ? ', melhor não juntar' : ''}` : 'Livre'}</span>
                </button>
              </li>
            )
          })}
      </ul>
    </Dialogo>
  )
}

function NovoTreino({ dia, T, correr, aoFechar }: { dia: Dia; T: Linha[]; correr: () => void; aoFechar: () => void }) {
  const hoje = useHoje()
  const cria = async (t: Tipo) => {
    if (t === 'corrida' && dia <= hoje) return correr()
    if (await fazer(gravar([novaLinhaDe('m-treinos', { data: dia, tipo: t, estado: 'planejado' })]), `${NOME[t]} marcado para ${quando(dia, hoje)}.`)) aoFechar()
  }
  return (
    <Dialogo titulo={`Treino para ${quando(dia, hoje)}`} aoFechar={aoFechar}>
      <ul>
        {(['a', 'b', 'c', 'corrida', 'outro'] as Tipo[]).map(t => (
          <li key={t} className="border-b border-linha last:border-0">
            <button type="button" onClick={() => cria(t)} className="flex min-h-13 w-full flex-wrap items-center gap-x-3 rounded-lg py-2 text-left hover:bg-suave">
              <Ponto cor={COR[t]} />
              <span className="font-semibold">{nomeCheio(t)}</span>
              {chocaria(T, dia, t) && <span className="text-alerta">Já há {t === 'b' ? 'corrida' : 'Dia B'} neste dia</span>}
            </button>
          </li>
        ))}
      </ul>
    </Dialogo>
  )
}

/** O que foi feito em um treino, com as marcas. Também marca à mão um treino feito fora do app */
function Feito({ l, aoFechar }: { l: Linha; aoFechar: () => void }) {
  const S = useSeries()
  const E = useLinhas('m-exercicios')
  const daqui = (S ?? []).filter(s => s.treino === l.id)
  const feito = estadoDe(l) === 'feito'
  const [min, poeMin] = useState(String(numeroDe(l.v.min) ?? ''))
  const [notas, poeNotas] = useState(textoDe(l.v.notas))
  return (
    <Dialogo titulo={nomeCheio(tipoDe(l))} aoFechar={aoFechar}>
      {daqui.length > 0 && (
        <ul className="mb-4">
          {(E ?? []).map(exercicio).filter(e => daqui.some(s => s.ex === e.id)).map(e => {
            const x = daqui.filter(s => s.ex === e.id).sort((a, b) => a.n - b.n)
            return (
              <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-linha py-2">
                <span className="wrap-anywhere">
                  {e.nome}
                  {x[0]!.nivel && <span className="text-ink2">, {x[0]!.nivel}</span>}
                </span>
                <b className="font-semibold tabular-nums">
                  {x.map(s => s.valor).join(', ')}
                  {e.seg && ' s'}
                </b>
              </li>
            )
          })}
        </ul>
      )}
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          const n = Number(min.replace(',', '.'))
          if (await fazer(gravar([celulas(l.id, { estado: 'feito', min: Number.isFinite(n) && n > 0 ? Math.round(n) : undefined, notas: notas.trim() || undefined })]), feito ? undefined : 'Treino marcado como feito.')) aoFechar()
        }}
      >
        <label className="block">
          <span className="mb-1 block text-[15px] font-semibold">Minutos</span>
          <input className="campo" inputMode="numeric" value={min} onChange={e => poeMin(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block text-[15px] font-semibold">Observações</span>
          <textarea className="campo" rows={3} maxLength={5000} value={notas} onChange={e => poeNotas(e.target.value)} />
        </label>
        <footer className="flex items-center justify-between gap-3">
          {feito ? (
            <Botao jeito="risco" onClick={async () => (await fazer(gravar([celulas(l.id, { estado: 'planejado' })]), 'Voltou para planejado.')) && aoFechar()}>
              Não foi feito
            </Botao>
          ) : (
            <span />
          )}
          <Botao type="submit" jeito="cheio">
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

const ORDEM = [1, 2, 3, 4, 5, 6, 0]
const NOMES_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
function MontarSemana({ T, aj }: { T: Linha[]; aj: AjusteTreino }) {
  const hoje = useHoje()
  const [s, poe] = useState<Semana>(aj.semana ?? SEMANA_PADRAO)
  const c = choqueNaSemana(s)
  const total = Object.values(s).reduce((n, L) => n + (L?.length ?? 0), 0)
  return (
    <>
      <Cabeca titulo={aj.semana ? 'Mudar a semana' : 'Monte a sua semana'} sobre={aj.semana ? 'Vale de hoje em diante. O que você já fez não muda.' : 'Toque nos treinos de cada dia. A Mesa repete toda semana, e dá para mudar um dia só quando precisar.'} />
      <div className="max-w-2xl">
        <ul className="vidro px-4 py-1">
          {ORDEM.map(d => (
            <li key={d} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-linha py-2.5 last:border-0">
              <span className="w-20 font-semibold">{NOMES_DIA[d]}</span>
              <span className="flex flex-wrap gap-1.5">
                {(['a', 'b', 'c', 'corrida'] as Tipo[]).map(t => {
                  const sim = !!s[d]?.includes(t)
                  return (
                    <button key={t} type="button" aria-pressed={sim} aria-label={`${NOME[t]} ${d === 0 || d === 6 ? 'no' : 'na'} ${NOMES_DIA[d]!.toLowerCase()}`} onClick={() => poe(o => ({ ...o, [d]: sim ? o[d]!.filter(x => x !== t) : [...(o[d] ?? []), t] }))} className={`min-h-11 rounded-xl px-3 font-semibold ${sim ? 'bg-acento text-sobre' : 'bg-suave hover:bg-forte'}`}>
                      {t === 'corrida' ? 'Corrida' : t.toUpperCase()}
                    </button>
                  )
                })}
              </span>
            </li>
          ))}
        </ul>
        {c && (
          <div role="alert" className="mt-4 rounded-2xl bg-marca px-4 py-3">
            <p>
              <b className="font-semibold">Dia B e corrida estão juntos</b> {c.d === 0 || c.d === 6 ? 'no' : 'na'} {NOMES_DIA[c.d]!.toLowerCase()}. As pernas ficam sem descanso.
            </p>
            {c.para !== null && (
              <Botao jeito="pes" className="mt-2" onClick={() => poe(o => ({ ...o, [c.d]: o[c.d]!.filter(x => x !== 'b'), [c.para!]: [...(o[c.para!] ?? []).filter(x => x !== 'b'), 'b'] }))}>
                Passar o Dia B para {NOMES_DIA[c.para]!.toLowerCase()}
              </Botao>
            )}
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <Botao jeito="cheio" disabled={!total} onClick={async () => (await fazer(trocarSemana(s, T, hoje, aj), 'Semana guardada.')) && ir('treino')}>
            Usar esta semana
          </Botao>
          {aj.semana && <Botao onClick={() => ir('treino')}>Cancelar</Botao>}
        </div>
      </div>
    </>
  )
}

/** A lista de exercícios, na ordem em que aparecem no treino */
function Exercicios() {
  const a = useMotor('m-exercicios')
  const L = useLinhas('m-exercicios')
  const S = useSeries()
  const [abre, poe] = useState<string | null>(null)
  const E = useMemo(() => (L ?? []).map(l => ({ l, e: exercicio(l) })), [L])
  if (!a || !L) return <Cabeca titulo="Exercícios" />
  const troca = (x: (typeof E)[number], y: (typeof E)[number]) => fazer(gravar([{ tabela: 'linhas', id: x.l.id, campos: { ordem: y.l.ordem } }, { tabela: 'linhas', id: y.l.id, campos: { ordem: x.l.ordem } }]))
  const novo = async (dia: string, bloco: string) => {
    const m = novaLinhaDe('m-exercicios', { nome: 'Exercício novo', dia, bloco, conta: 'reps', series: bloco === 'aq' ? 1 : 3, alvo: 10, desc: bloco === 'aq' ? 0 : 60 })
    if (await fazer(gravar([m]))) poe(m.id)
  }
  return (
    <>
      <Cabeca titulo="Exercícios" sobre="Toque para mudar séries, alvo, descanso e níveis." />
      <div className="max-w-3xl">
        <Botao className="mb-5" onClick={() => trocar('treino')}>
          Voltar ao treino
        </Botao>
        {(['a', 'b', 'c'] as Tipo[]).map(t =>
          [true, false].map(aq => {
            const G = E.filter(x => x.e.dia === t && x.e.aq === aq)
            return (
              <section key={t + aq} className="vidro mb-4 px-4 pt-3 pb-2">
                <header className="flex min-h-11 items-center justify-between gap-3">
                  <h2 className="text-xl font-bold">
                    {NOME[t]}, {aq ? 'aquecimento' : 'treino'}
                  </h2>
                  <SoIcone rotulo={`Novo exercício em ${NOME[t]}, ${aq ? 'aquecimento' : 'treino'}`} onClick={() => novo(t, aq ? 'aq' : 'tr')}>
                    <Plus size={22} aria-hidden />
                  </SoIcone>
                </header>
                <ul>
                  {G.map((x, i) => {
                    const u = S && sessoes(S, x.e.id)[0]
                    return (
                      <li key={x.e.id} className="flex items-center border-b border-linha last:border-0">
                        <button type="button" onClick={() => poe(x.e.id)} className="min-h-13 min-w-0 flex-1 py-2 text-left">
                          <span className="block wrap-anywhere">{x.e.nome}</span>
                          <span className="block text-[14.5px] text-ink2 wrap-anywhere">{[x.e.nivel, alvoFalado(x.e), u && `última: ${u.L.map(s => s.valor).join(', ')}${x.e.seg ? ' s' : ''}`].filter(Boolean).join(', ')}</span>
                        </button>
                        <SoIcone rotulo={`Subir ${x.e.nome}`} disabled={!i} className="disabled:opacity-30" onClick={() => troca(x, G[i - 1]!)}>
                          <ArrowUp size={19} aria-hidden />
                        </SoIcone>
                        <SoIcone rotulo={`Descer ${x.e.nome}`} disabled={i === G.length - 1} className="disabled:opacity-30" onClick={() => troca(x, G[i + 1]!)}>
                          <ArrowDown size={19} aria-hidden />
                        </SoIcone>
                      </li>
                    )
                  })}
                </ul>
                {!G.length && <Nada>Nenhum exercício ainda.</Nada>}
              </section>
            )
          }),
        )}
      </div>
      {abre && <Ficha a={a} id={abre} aoFechar={() => poe(null)} />}
    </>
  )
}

import { ArrowLeft, ArrowRight, Check, Minus, Play, Plus, Square, X } from 'lucide-react'
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { fazer } from '../../app/avisos'
import { trocar } from '../../app/rota'
import { apitar, prepararSom, useTelaAcesa } from '../../app/som'
import { poeConf } from '../../dados/banco'
import { dataCurta } from '../../dados/datas'
import type { Linha } from '../../dados/esquema'
import { gravar, type Mudanca } from '../../dados/gravar'
import { quantos } from '../../motor/texto'
import { Botao, Dialogo, Nada, Rotulo, SoIcone } from '../../ui/ui'
import { useLinhas } from '../nucleo/ganchos'
import { celulas } from '../nucleo/modulo'
import { Esforco } from '../nucleo/pecas'
import { alvoFalado, estadoDe, exercicio, gravaSerie, medida, NOME, recorde, sessoes, subida, tempo, tipoDe, type Exercicio, type Serie } from './plano'
import { useAgora, useSeries, type Agora } from './usar'

/** Redesenha enquanto há um relógio andando; a hora vem sempre do relógio do aparelho */
function useTique(sim: boolean) {
  const [, f] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (!sim) return
    const t = setInterval(f, 250)
    return () => clearInterval(t)
  }, [sim])
}
/** Volta para a semana, a não ser que a pessoa já tenha ido para outra tela */
const volta = () => location.hash.startsWith('#/treino/fazer') && trocar('treino')
const relogio = (ms: number) => tempo(Math.max(0, Math.floor(ms / 1000)) / 60)

/** Um exercício por vez, com botões grandes. Cada série é guardada na hora */
export function Fazer({ id, T }: { id: string; T: Linha[] }) {
  const l = T.find(x => x.id === id)
  const agora = useAgora()
  const S = useSeries()
  const X = useLinhas('m-exercicios')
  const E = useMemo(() => {
    const L = (X ?? []).map(exercicio).filter(e => l && e.dia === tipoDe(l))
    return [...L.filter(e => e.aq), ...L.filter(e => !e.aq)]
  }, [X, l && tipoDe(l)])
  const some = !l || estadoDe(l) === 'feito'
  useEffect(() => {
    if (some) volta()
    else if (agora !== undefined && agora?.id !== id) poeConf('treino-agora', { id, ini: Date.now(), aq: [], i: 0 } satisfies Agora)
  }, [some, agora, id])
  if (some || !l || !S || !X || agora?.id !== id) return null
  if (!E.length)
    return (
      <>
        <h1 className="mb-3 text-3xl font-extrabold">{NOME[tipoDe(l)]}</h1>
        <Nada>Este dia ainda não tem exercícios.</Nada>
        <Botao className="mt-4" onClick={() => trocar('treino/exercicios')}>
          Pôr exercícios
        </Botao>
      </>
    )
  return <Execucao l={l} a={agora} E={E} S={S} />
}

function Execucao({ l, a, E, S }: { l: Linha; a: Agora; E: Exercicio[]; S: Serie[] }) {
  const [fim, poeFim] = useState(false)
  const i = Math.min(a.i, E.length - 1)
  const e = E[i]!
  const daqui = S.filter(s => s.treino === l.id)
  const muda = (m: Partial<Agora>) => poeConf('treino-agora', { ...a, ...m })
  const vai = (n: number) => (muda({ i: Math.max(0, Math.min(E.length - 1, n)) }), scrollTo(0, 0))
  const pronto = (x: Exercicio) => (x.aq ? a.aq.includes(x.id) : daqui.filter(s => s.ex === x.id).length >= x.series)
  useTelaAcesa(true)
  useTique(true)
  const descansar = (seg: number) => (seg > 0 ? { ate: Date.now() + seg * 1000, total: seg } : undefined)
  const guarda = async (n: number, valor: number) => {
    prepararSom()
    if (!(await fazer(gravaSerie(l, e, n, valor)))) return
    const feitas = new Set([...daqui.filter(s => s.ex === e.id).map(s => s.n), n]).size
    const novas = !daqui.some(s => s.ex === e.id && s.n === n)
    const ultimo = i === E.length - 1
    // Corrigir uma série já feita não mexe no descanso nem troca de exercício
    if (!novas) return
    await muda({ descanso: feitas >= e.series && ultimo ? undefined : descansar(e.desc), i: feitas === e.series && !ultimo ? i + 1 : i })
    if (feitas === e.series && ultimo) poeFim(true)
  }
  return (
    <div data-ocupado className="mx-auto max-w-xl max-md:pb-10">
      <header className="mb-3 flex items-center gap-2">
        <SoIcone rotulo="Sair, sem terminar" onClick={() => trocar('treino')}>
          <X size={24} aria-hidden />
        </SoIcone>
        <p className="min-w-0 flex-1 font-semibold">
          {NOME[tipoDe(l)]} <span className="font-normal text-ink2 tabular-nums">{relogio(Date.now() - a.ini)}</span>
        </p>
        <Botao onClick={() => poeFim(true)}>Terminar</Botao>
      </header>
      <ol aria-label="Exercícios do treino" className="mb-6 flex gap-1">
        {E.map((x, k) => (
          <li key={x.id} className="flex-1">
            <button type="button" aria-label={`${x.nome}${pronto(x) ? ', feito' : ''}`} aria-current={k === i ? 'step' : undefined} onClick={() => vai(k)} className="flex h-8 w-full items-center">
              <i className={`h-1.5 w-full rounded-full ${k === i ? 'bg-ink' : pronto(x) ? 'bg-acento' : 'bg-forte'}`} />
            </button>
          </li>
        ))}
      </ol>
      {e.aq ? (
        <Aquece key={e.id} e={e} feito={a.aq.includes(e.id)} pronto={() => muda({ aq: [...new Set([...a.aq, e.id])], i: Math.min(i + 1, E.length - 1) })} />
      ) : (
        <Series key={e.id} e={e} L={daqui.filter(s => s.ex === e.id).sort((x, y) => x.n - y.n)} S={S} treino={l.id} guarda={guarda} />
      )}
      <nav aria-label="Trocar de exercício" className="mt-8 flex items-center justify-between gap-3">
        <Botao disabled={!i} onClick={() => vai(i - 1)}>
          <ArrowLeft size={18} aria-hidden /> Anterior
        </Botao>
        <span className="text-ink2 tabular-nums">
          {i + 1} de {E.length}
        </span>
        {i < E.length - 1 ? (
          <Botao onClick={() => vai(i + 1)}>
            Próximo <ArrowRight size={18} aria-hidden />
          </Botao>
        ) : (
          <Botao jeito="cheio" onClick={() => poeFim(true)}>
            Terminar
          </Botao>
        )}
      </nav>
      {a.descanso && <Descanso key={a.descanso.ate} d={a.descanso} mais={() => muda({ descanso: { ate: Math.max(Date.now(), a.descanso!.ate) + 15000, total: a.descanso!.total + 15 } })} fecha={() => muda({ descanso: undefined })} />}
      {fim && <Fim l={l} a={a} E={E} S={S} aoFechar={() => poeFim(false)} />}
    </div>
  )
}

function Descanso({ d, mais, fecha }: { d: NonNullable<Agora['descanso']>; mais: () => void; fecha: () => void }) {
  const falta = d.ate - Date.now()
  const acabou = falta <= 0
  // Só apita se acabou agora: quem volta ao app muito depois não leva susto
  const tocou = useRef(falta < -3000)
  useEffect(() => {
    if (!acabou || tocou.current) return
    tocou.current = true
    apitar(3)
  }, [acabou])
  return (
    <div className="z-30 mt-6 overflow-hidden bg-ink text-papel max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:rounded-t-2xl md:sticky md:bottom-6 md:rounded-2xl">
      <div className="h-1.5 bg-papel/20">
        <div className="h-full bg-papel" style={{ width: `${Math.max(0, Math.min(100, (falta / 1000 / d.total) * 100))}%` }} />
      </div>
      <div className="flex items-center gap-3 px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))]">
        <p role="timer" className="min-w-0 flex-1">
          <span className="block text-[15px]">{acabou ? 'Hora da próxima série' : 'Descanso'}</span>
          <b className="font-tit text-4xl leading-none tabular-nums">{relogio(acabou ? 0 : falta + 999)}</b>
        </p>
        <button type="button" onClick={mais} className="min-h-12 rounded-xl px-3 font-semibold underline underline-offset-4">
          Mais 15 s
        </button>
        <button type="button" onClick={fecha} className="min-h-12 rounded-xl bg-papel px-5 font-semibold text-ink">
          {acabou ? 'Pronto' : 'Pular'}
        </button>
      </div>
    </div>
  )
}

const Titulo = ({ e }: { e: Exercicio }) => (
  <>
    <h1 className="text-[clamp(30px,8vw,42px)] font-extrabold wrap-anywhere">{e.nome}</h1>
    <p className="mt-1 text-lg wrap-anywhere">
      {e.nivel && <b className="font-semibold">{e.nivel}, </b>}
      {alvoFalado(e)}
    </p>
    {e.notas && <p className="mt-2 text-ink2 wrap-anywhere whitespace-pre-line">{e.notas}</p>}
  </>
)
/** Contagem de segundos: apita no alvo e segue contando até parar */
function Cronometro({ alvo, parou }: { alvo: number; parou: (s: number) => void }) {
  const [ini, poe] = useState<number | null>(null)
  const seg = ini === null ? 0 : Math.floor((Date.now() - ini) / 1000)
  const tocou = useRef(false)
  useTique(ini !== null)
  useEffect(() => {
    if (ini === null || tocou.current || !alvo || seg < alvo) return
    tocou.current = true
    apitar(2)
  }, [ini, seg, alvo])
  return (
    <button
      type="button"
      onClick={() => {
        if (ini === null) {
          prepararSom()
          tocou.current = false
          poe(Date.now())
        } else {
          parou(seg)
          poe(null)
        }
      }}
      className={`flex min-h-20 w-full items-center justify-center gap-4 rounded-2xl px-4 text-xl font-bold ${ini === null ? 'bg-suave hover:bg-forte' : 'bg-marca'}`}
    >
      {ini === null ? (
        <>
          <Play size={24} aria-hidden /> Cronometrar
        </>
      ) : (
        <>
          <Square size={24} aria-hidden />
          <span className="font-tit text-5xl tabular-nums" role="timer">
            {seg}
          </span>
          Parar
        </>
      )}
    </button>
  )
}

function Aquece({ e, feito, pronto }: { e: Exercicio; feito: boolean; pronto: () => void }) {
  return (
    <section>
      <p className="mb-1 font-semibold text-ink2">Aquecimento</p>
      <Titulo e={e} />
      {e.seg && (
        <div className="mt-6">
          <Cronometro alvo={e.alvo} parou={() => {}} />
        </div>
      )}
      <Botao jeito="cheio" className="mt-6 min-h-16! w-full text-xl" onClick={pronto}>
        <Check size={24} aria-hidden /> {feito ? 'Feito, próximo' : 'Feito'}
      </Botao>
    </section>
  )
}

function Series({ e, L, S, treino, guarda }: { e: Exercicio; L: Serie[]; S: Serie[]; treino: string; guarda: (n: number, v: number) => Promise<void> }) {
  const antes = sessoes(S.filter(s => s.treino !== treino), e.id)[0]
  const [corrige, poeCorrige] = useState<number | null>(null)
  const proxima = (L.at(-1)?.n ?? 0) + 1
  const n = corrige ?? proxima
  // Começa pela última marca da mesma série; sem ela, pela série anterior de hoje ou pelo alvo
  const palpite = (k: number) => L.find(s => s.n === k)?.valor ?? antes?.L.find(s => s.n === k && s.nivel === e.nivel)?.valor ?? L.at(-1)?.valor ?? e.alvo
  const [valor, poeValor] = useState(palpite(n))
  const [vendo, poeVendo] = useState(false)
  useEffect(() => poeValor(palpite(n)), [n, L.length])
  const passo = e.seg ? 5 : 1
  const total = Math.max(e.series, L.length)
  return (
    <section>
      <Titulo e={e} />
      <p className="mt-2 text-ink2 wrap-anywhere">
        {antes ? (
          <>
            Última vez, {dataCurta(antes.data)}: <b className="font-semibold text-ink tabular-nums">{antes.L.map(s => s.valor).join(', ')}{e.seg && ' s'}</b>
            {antes.L[0]!.nivel && antes.L[0]!.nivel !== e.nivel && `, em ${antes.L[0]!.nivel}`}
          </>
        ) : (
          'Primeira vez com marcas aqui.'
        )}
      </p>
      <ol aria-label="Séries" className="mt-5 flex flex-wrap gap-2">
        {Array.from({ length: total }, (_, k) => {
          const s = L.find(s => s.n === k + 1)
          const nesta = n === k + 1
          return (
            <li key={k}>
              <button
                type="button"
                disabled={!s}
                aria-label={s ? `Corrigir a série ${k + 1}: ${medida(e, s.valor)}` : `Série ${k + 1}, por fazer`}
                onClick={() => poeCorrige(corrige === k + 1 ? null : k + 1)}
                className={`grid h-16 min-w-16 place-items-center rounded-2xl px-3 text-2xl font-bold tabular-nums ${s ? 'bg-acento text-sobre' : 'bg-suave text-ink2'} ${nesta ? 'outline-3 outline-offset-2 outline-tinta' : ''}`}
              >
                {s ? s.valor : k + 1 === n ? '…' : ''}
              </button>
            </li>
          )
        })}
      </ol>
      <h2 className="mt-7 mb-2 text-xl font-bold">
        {corrige ? `Corrigir a série ${corrige}` : n > e.series ? 'Série extra' : `Série ${n}`}
        {e.lados && <span className="font-sans text-base font-normal text-ink2">, cada lado</span>}
      </h2>
      {e.seg && (
        <div className="mb-3">
          <Cronometro alvo={e.alvo} parou={s => poeValor(Math.max(1, s))} />
        </div>
      )}
      <div className="flex items-center justify-between gap-3">
        <button type="button" aria-label={`Menos ${passo}`} onClick={() => poeValor(v => Math.max(0, v - passo))} className="grid size-18 flex-none place-items-center rounded-2xl bg-suave hover:bg-forte">
          <Minus size={30} aria-hidden />
        </button>
        <label className="min-w-0 flex-1 text-center">
          <input
            aria-label={e.seg ? 'Segundos' : 'Repetições'}
            inputMode="numeric"
            className="w-full rounded-xl bg-transparent text-center font-tit text-6xl! font-extrabold tabular-nums"
            value={String(valor)}
            onChange={x => poeValor(Math.min(9999, Number(x.target.value.replace(/\D/g, '')) || 0))}
            onFocus={x => x.target.select()}
          />
          <span className="block text-ink2">{e.seg ? 'segundos' : 'repetições'}</span>
        </label>
        <button type="button" aria-label={`Mais ${passo}`} onClick={() => poeValor(v => v + passo)} className="grid size-18 flex-none place-items-center rounded-2xl bg-suave hover:bg-forte">
          <Plus size={30} aria-hidden />
        </button>
      </div>
      <Botao
        jeito="cheio"
        className="mt-5 min-h-16! w-full text-xl"
        disabled={!valor || vendo}
        onClick={async () => {
          poeVendo(true)
          await guarda(n, valor)
          poeCorrige(null)
          poeVendo(false)
        }}
      >
        <Check size={24} aria-hidden /> {corrige ? 'Guardar' : 'Feito'}
      </Botao>
    </section>
  )
}

/** Resumo do treino: recordes, o que dá para dificultar e o esforço */
function Fim({ l, a, E, S, aoFechar }: { l: Linha; a: Agora; E: Exercicio[]; S: Serie[]; aoFechar: () => void }) {
  const daqui = S.filter(s => s.treino === l.id)
  const [min, poeMin] = useState(String(Math.max(1, Math.round((Date.now() - a.ini) / 6e4))))
  const [esforco, poeEsforco] = useState<number | undefined>()
  const [notas, poeNotas] = useState('')
  // Fica como estava ao abrir: aceitar uma sugestão não faz surgir outra no lugar
  const [sobe] = useState(() => E.flatMap(e => { const s = daqui.some(x => x.ex === e.id) && subida(e, S); return s ? [{ e, s }] : [] }))
  const [marcas] = useState(() => E.flatMap(e => { const r = recorde(e, S, l.id); return r ? [{ e, r }] : [] }))
  const [aceitos, poeAceitos] = useState<string[]>([])
  const falta = E.filter(e => !e.aq && daqui.filter(s => s.ex === e.id).length < e.series).length
  return (
    <Dialogo titulo="Terminar o treino" aoFechar={aoFechar}>
      <p>
        {quantos(daqui.length, 'série feita', 'séries feitas')}
        {falta > 0 && `. ${quantos(falta, 'exercício ficou', 'exercícios ficaram')} sem todas as séries`}.
      </p>
      {marcas.length > 0 && (
        <section className="mt-4 rounded-2xl bg-marca p-4">
          <h3 className="text-lg font-bold">{marcas.length === 1 ? 'Marca nova' : 'Marcas novas'}</h3>
          <ul>
            {marcas.map(({ e, r }) => (
              <li key={e.id}>
                {e.nome}
                {e.nivel && `, ${e.nivel}`}: <b className="tabular-nums">{medida(e, r)}</b>
              </li>
            ))}
          </ul>
        </section>
      )}
      {sobe.length > 0 && (
        <section className="mt-4">
          <h3 className="text-lg font-bold">Dá para subir</h3>
          <p className="text-ink2">Alvo batido em todas as séries, dois treinos seguidos.</p>
          <ul className="mt-2">
            {sobe.map(({ e, s }) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-3 border-b border-linha py-2 last:border-0">
                <span className="min-w-0 wrap-anywhere">{e.nome}</span>
                {aceitos.includes(e.id) ? (
                  <span className="text-ink2">Mudado</span>
                ) : (
                  <Botao onClick={async () => (await fazer(gravar([celulas(e.id, s)]))) && poeAceitos(A => [...A, e.id])}>{'nivel' in s ? `Passar para ${s.nivel}` : `Alvo de ${medida(e, s.alvo)}`}</Botao>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <form
        className="mt-5 grid gap-4"
        onSubmit={async ev => {
          ev.preventDefault()
          const n = Number(min)
          if (!(await fazer(gravar([celulas(l.id, { estado: 'feito', min: n > 0 ? Math.round(n) : undefined, esforco, notas: notas.trim() || undefined })]), 'Treino guardado.'))) return
          aoFechar()
          await poeConf('treino-agora', null)
        }}
      >
        <Esforco valor={esforco} muda={poeEsforco} />
        <Rotulo t="Minutos">
          <input className="campo" inputMode="numeric" value={min} onChange={x => poeMin(x.target.value.replace(/\D/g, ''))} />
        </Rotulo>
        <Rotulo t="Observações">
          <textarea className="campo" rows={2} maxLength={5000} value={notas} onChange={x => poeNotas(x.target.value)} />
        </Rotulo>
        <footer className="flex flex-wrap items-center justify-between gap-3">
          <Botao
            jeito="risco"
            onClick={async () => {
              const M: Mudanca[] = daqui.map(s => ({ tabela: 'linhas', id: s.id, campos: null }))
              aoFechar()
              await poeConf('treino-agora', null)
              volta()
              await fazer(gravar(M), 'Treino descartado.')
            }}
          >
            Descartar
          </Botao>
          <Botao type="submit" jeito="cheio">
            Guardar treino
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

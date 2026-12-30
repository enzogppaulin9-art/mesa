import { Check, ChevronLeft, ChevronRight, Dumbbell, MapPin } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type TouchEvent } from 'react'
import { fazer } from '../../app/avisos'
import { ir } from '../../app/rota'
import { dataCurta, dataDe, dataFalada, diaDaSemana, horaDe, horaFalada, isoDe, mesCurto, segunda, semanaLonga, somaDias, type Dia } from '../../dados/datas'
import type { Tarefa } from '../../dados/esquema'
import type { Resumo } from '../../elo/caderno'
import { quantos } from '../../motor/texto'
import { Botao, Dialogo, Ponto, SoIcone } from '../../ui/ui'
import type { Marcado } from '../atendimentos/usar'
import { concluir, reabrir } from '../tarefas/acoes'
import type { Rascunho } from '../tarefas/Editar'
import { useTreinos } from '../treino/usar'
import { eventos, ladoALado, type Evento } from './eventos'

type Jeito = 'dia' | 'semana'
const LETRA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const GUARDA = 'agenda-jeito'
const hora = (min: number) => horaFalada(`${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`)
const NADA: never[] = []

interface Props {
  T: Tarefa[]
  cad: Resumo | null
  marcados: Marcado[]
  hoje: Dia
  agora: number
  abre: (t: Rascunho) => void
}
/** O dia ou a semana em horas, como no Google Agenda. As aulas vêm dele, pelo Caderno; tarefas, treino e atendimentos são da Mesa */
export function Agenda({ T, cad, marcados, hoje, agora, abre }: Props) {
  const [jeito, poeJeito] = useState<Jeito>(() => (localStorage.getItem(GUARDA) === 'semana' ? 'semana' : 'dia'))
  const [sel, poeSel] = useState(hoje)
  const [ve, poeVe] = useState<Evento | null>(null)
  const [tudo, poeTudo] = useState(false)
  const [inteira, poeInteira] = useState(false)
  const treinos = useTreinos()?.T ?? NADA
  // Virou o dia com o app aberto: quem estava em hoje continua em hoje
  const antes = useRef(hoje)
  useEffect(() => {
    if (antes.current !== hoje) poeSel(s => (s === antes.current ? hoje : s))
    antes.current = hoje
  }, [hoje])

  const seg = segunda(sel)
  const S = useMemo(() => Array.from({ length: 7 }, (_, i) => somaDias(seg, i)), [seg])
  const daSemana = useMemo(() => eventos(seg, 7, { T, cad, marcados, treinos }), [seg, T, cad, marcados, treinos])
  const D = jeito === 'dia' ? [sel] : S
  const de = D[0]!
  const L = D.map(d => daSemana.filter(e => e.dia === d))
  const semHora = L.map(X => X.filter(e => e.ini === undefined))
  const cabem = jeito === 'dia' ? 4 : 2
  const maior = Math.max(...semHora.map(X => X.length))
  const diaAgora = isoDe(new Date(agora))
  const minAgora = new Date(agora).getHours() * 60 + new Date(agora).getMinutes()

  const muda = (j: Jeito) => {
    localStorage.setItem(GUARDA, j)
    poeJeito(j)
    poeTudo(false)
  }
  const anda = (n: number) => (poeSel(s => somaDias(s, n * (jeito === 'dia' ? 1 : 7))), poeTudo(false))
  const abreEvento = (e: Evento) => (e.tarefa ? abre(e.tarefa) : poeVe(e))

  // Abre na hora que interessa: agora, ou o primeiro compromisso
  const rola = useRef<HTMLDivElement>(null)
  const dentro = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const r = rola.current
    if (!r || inteira) return
    const px = dentro.current!.clientHeight / 1440
    const primeiro = Math.min(...L.flat().flatMap(e => (e.ini === undefined ? [] : [e.ini])))
    const alvo = D.includes(diaAgora) ? Math.min(minAgora - 60, primeiro >= minAgora - 180 ? primeiro - 20 : Infinity) : Number.isFinite(primeiro) ? primeiro - 20 : 7 * 60
    r.scrollTop = Math.max(0, alvo) * px
  }, [jeito, de, inteira])

  // Passar o dedo de lado troca de dia ou de semana
  const dedo = useRef<{ x: number; y: number } | null>(null)
  const pega = (e: TouchEvent) => (dedo.current = e.touches.length === 1 ? { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY } : null)
  const solta = (e: TouchEvent) => {
    const a = dedo.current
    const t = e.changedTouches[0]
    dedo.current = null
    if (!a || !t) return
    const dx = t.clientX - a.x
    if (Math.abs(dx) > 56 && Math.abs(dx) > 2.2 * Math.abs(t.clientY - a.y)) anda(dx < 0 ? 1 : -1)
  }

  const fim = D.at(-1)!
  const titulo = jeito === 'dia' ? dataFalada(sel).replace(/^\S+ /, '') : seg.slice(0, 7) === fim.slice(0, 7) ? `${dataDe(seg).getDate()} a ${dataDe(fim).getDate()} de ${mesCurto(fim)}` : `${dataDe(seg).getDate()} ${mesCurto(seg)} a ${dataDe(fim).getDate()} ${mesCurto(fim)}`
  const colunas = { gridTemplateColumns: `var(--calha) repeat(${D.length}, minmax(0, 1fr))` }
  const comHoje = D.includes(hoje)
  return (
    <section aria-label="Agenda" className="agenda isolate mb-7 max-md:-mx-4" data-jeito={jeito}>
      <header className="flex items-center gap-1 pb-1 max-md:px-2">
        <SoIcone rotulo={jeito === 'dia' ? 'Dia anterior' : 'Semana anterior'} className="max-md:size-10!" onClick={() => anda(-1)}>
          <ChevronLeft size={21} aria-hidden />
        </SoIcone>
        <SoIcone rotulo={jeito === 'dia' ? 'Próximo dia' : 'Próxima semana'} className="max-md:size-10!" onClick={() => anda(1)}>
          <ChevronRight size={21} aria-hidden />
        </SoIcone>
        <h2 aria-live="polite" className="min-w-0 flex-1 truncate pl-1 text-[17px] font-bold md:text-xl">
          <span className="sr-only">Agenda, </span>
          {titulo}
        </h2>
        {!comHoje && (
          <button type="button" onClick={() => poeSel(hoje)} className="min-h-10 rounded-lg border border-linha px-2.5 text-[14.5px] font-semibold hover:bg-suave">
            Hoje
          </button>
        )}
        <div role="group" aria-label="Mostrar" className="flex flex-none rounded-lg bg-suave p-0.5">
          {(['dia', 'semana'] as const).map(j => (
            <button key={j} type="button" aria-pressed={j === jeito} onClick={() => muda(j)} className={`min-h-9 rounded-md px-2.5 text-[14.5px] font-semibold ${j === jeito ? 'bg-papel text-tinta shadow-sm' : 'text-ink2'}`}>
              {j === 'dia' ? 'Dia' : 'Semana'}
            </button>
          ))}
        </div>
      </header>
      <div onTouchStart={pega} onTouchEnd={solta} className="overflow-hidden border-y border-linha md:rounded-xl md:border">
        <div className={`grid border-b border-linha ${jeito === 'dia' ? 'px-1' : ''}`} style={jeito === 'dia' ? { gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' } : colunas}>
          {jeito === 'semana' && <span />}
          {S.map(d => {
            const E = daSemana.filter(e => e.dia === d && !e.feito)
            const aqui = d === sel && jeito === 'dia'
            return (
              <button
                key={d}
                type="button"
                aria-current={aqui ? 'date' : undefined}
                aria-label={`${dataFalada(d)}${E.length ? `, ${quantos(E.length, 'item', 'itens')}` : ''}`}
                onClick={() => (poeSel(d), poeTudo(false), jeito === 'semana' && muda('dia'))}
                className="grid justify-items-center gap-px py-1.5 hover:bg-suave"
              >
                <span aria-hidden className={`text-[12px] leading-4 font-semibold ${d === hoje ? 'text-tinta' : 'text-ink2'}`}>
                  <span className="md:hidden">{LETRA[diaDaSemana(d)]}</span>
                  <span className="max-md:hidden">{semanaLonga(d).slice(0, 3)}</span>
                </span>
                <span aria-hidden className={`grid size-7 place-items-center rounded-full text-[15.5px] font-semibold tabular-nums ${d === hoje ? 'bg-azul text-white' : aqui ? 'bg-forte text-tinta' : ''} ${aqui && d === hoje ? 'ring-2 ring-tinta ring-offset-1 ring-offset-papel' : ''}`}>
                  {dataDe(d).getDate()}
                </span>
                {jeito === 'dia' && (
                  <span aria-hidden className="flex h-1.5 gap-0.5">
                    {[...new Set(E.map(e => e.cor))].slice(0, 3).map(c => (
                      <i key={c} className="size-1.5 rounded-full" style={{ background: c }} />
                    ))}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        {maior > 0 && (
          <div role="group" aria-label="O dia todo" className="grid border-b border-linha py-1" style={colunas}>
            <span aria-hidden className="ag-hora self-start pt-0.5 pr-1.5 text-right text-ink2">
              dia
            </span>
            {semHora.map((X, i) => {
              // Uma sobra de um só não merece um botão no lugar dela
              const mostra = tudo || X.length <= cabem + 1 ? X : X.slice(0, cabem)
              return (
                <div key={D[i]} className="grid content-start gap-0.5 px-px">
                  {mostra.map(e => (
                    <Faixa key={e.k} e={e} abre={() => abreEvento(e)} hoje={hoje} largo={jeito === 'dia'} />
                  ))}
                  {X.length > mostra.length && (
                    <button type="button" aria-label={`Mostrar mais ${X.length - mostra.length} de ${dataFalada(D[i]!)}`} onClick={() => poeTudo(true)} className="ag-letra min-h-6 rounded px-1 text-left font-semibold text-ink2 hover:bg-suave">
                      {jeito === 'dia' ? `Mais ${X.length - mostra.length}` : `+${X.length - mostra.length}`}
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}
        <div ref={rola} tabIndex={-1} className={inteira ? '' : 'ag-rola overflow-y-auto'}>
          <div ref={dentro} className="ag-horas relative grid" style={colunas}>
            <div aria-hidden className="relative">
              {Array.from({ length: 23 }, (_, h) => (
                <span key={h} className="ag-hora absolute right-1.5 -translate-y-1/2 text-ink2 tabular-nums" style={{ top: `${((h + 1) / 24) * 100}%` }}>
                  {h + 1}h
                </span>
              ))}
            </div>
            {D.map((d, i) => (
              <div
                key={d}
                role="group"
                aria-label={dataFalada(d)}
                className="ag-dia relative border-l border-linha"
                // Tocar em um horário vazio cria uma tarefa ali
                onClick={e => {
                  if (e.target !== e.currentTarget) return
                  const m = Math.floor(((e.nativeEvent.offsetY / e.currentTarget.clientHeight) * 1440) / 30) * 30
                  abre({ vence: d, hora: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` })
                }}
              >
                {ladoALado(L[i]!).map(({ e, c, n }) => (
                  <Caixa key={e.k} e={e} abre={() => abreEvento(e)} hoje={hoje} largo={jeito === 'dia'} style={lugar(c, n, jeito === 'dia')} />
                ))}
                {d === diaAgora && (
                  <span aria-hidden className="pointer-events-none absolute inset-x-0 z-9 border-t-2 border-alerta" style={{ top: `${(minAgora / 1440) * 100}%` }}>
                    <i className="absolute -top-[5px] -left-1 size-2 rounded-full bg-alerta" />
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <footer className="flex items-start justify-between gap-3 pt-1 max-md:px-4">
        <Fonte cad={cad} de={de} ate={fim} />
        <button type="button" aria-expanded={inteira} onClick={() => poeInteira(!inteira)} className="min-h-9 flex-none text-[14px] font-semibold text-tinta underline underline-offset-4">
          {inteira ? 'Recolher' : 'Ver as 24 horas'}
        </button>
      </footer>
      {ve && <Ver e={ve} hoje={hoje} abre={abre} aoFechar={() => poeVe(null)} />}
    </section>
  )
}

/** Na semana as colunas são estreitas: o de cima cobre um pouco o de baixo, para sobrar nome nos dois */
const lugar = (c: number, n: number, largo: boolean): CSSProperties => {
  const w = 100 / n
  return { left: `${c * w}%`, width: `calc(${largo || c === n - 1 ? w : Math.min(100 - c * w, w * 1.5)}% - 2px)`, zIndex: c }
}
const cores = (e: Evento): CSSProperties => ({ background: `color-mix(in srgb, ${e.cor} ${e.feito ? 9 : 20}%, var(--papel))`, borderLeftColor: e.cor })
const falado = (e: Evento) => `${e.titulo}${e.ini === undefined ? '' : `, ${hora(e.ini)}`}${e.feito ? (e.tipo === 'treino' ? ', feito' : ', concluída') : ''}`

/** A caixinha da tarefa, que conclui ali mesmo */
function Marca({ t, hoje }: { t: Tarefa; hoje: Dia }) {
  const feita = t.estado === 'feita'
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={feita}
      aria-label={`Marcar ${t.titulo}`}
      onClick={() => fazer(feita ? reabrir(t) : concluir(t, hoje), feita ? 'Tarefa reaberta.' : 'Concluída.')}
      className="-my-1 -ml-1 grid w-8 flex-none place-items-center self-stretch"
    >
      <span className={`grid size-4 place-items-center rounded-[5px] border-[1.5px] ${feita ? 'border-azul bg-azul text-white' : 'border-ink2 bg-papel'}`}>{feita && <Check size={11} strokeWidth={3.5} aria-hidden />}</span>
    </button>
  )
}
function Faixa({ e, abre, hoje, largo }: { e: Evento; abre: () => void; hoje: Dia; largo: boolean }) {
  return (
    <div className={`flex min-w-0 items-center overflow-hidden rounded-[5px] border-l-[3px] ${largo ? 'min-h-7' : 'min-h-5'}`} style={cores(e)}>
      {largo && e.tarefa && <Marca t={e.tarefa} hoje={hoje} />}
      <button type="button" aria-label={falado(e)} onClick={abre} className={`ag-letra flex min-w-0 flex-1 items-center gap-1 self-stretch px-1 text-left ${e.feito ? 'text-ink2 line-through' : 'font-medium'}`}>
        {largo && e.tipo === 'treino' && <Dumbbell size={13} aria-hidden className="flex-none" />}
        <span className="truncate">{largo && e.tipo === 'prova' && !/prova/i.test(e.titulo) ? `Prova: ${e.titulo}` : e.titulo}</span>
      </button>
    </div>
  )
}
function Caixa({ e, abre, hoje, largo, style }: { e: Evento; abre: () => void; hoje: Dia; largo: boolean; style: CSSProperties }) {
  const dura = e.fim! - e.ini!
  return (
    <div className="ag-caixa absolute flex overflow-hidden rounded-[5px] border-l-[3px] outline-1 outline-papel" style={{ ...cores(e), ...style, top: `${(e.ini! / 1440) * 100}%`, height: `max(${(dura / 1440) * 100}% - 1px, var(--meia) - 1px)` }}>
      {largo && e.tarefa && <Marca t={e.tarefa} hoje={hoje} />}
      <button type="button" aria-label={falado(e)} onClick={abre} className={`ag-letra flex min-w-0 flex-1 flex-col self-stretch overflow-hidden text-left ${largo ? 'px-1.5 py-0.5' : 'px-0.5'} ${dura <= 30 && largo ? 'justify-center' : ''} ${e.feito ? 'text-ink2 line-through' : ''}`}>
        <span className={`max-w-full font-semibold ${dura <= 30 ? 'truncate' : `wrap-anywhere ${largo ? 'hyphens-auto' : ''}`}`}>
          {e.titulo}
          {largo && dura <= 30 && <span className="font-normal text-ink2">, {hora(e.ini!)}</span>}
        </span>
        {largo && dura > 30 && (
          <span className="max-w-full text-ink2 wrap-anywhere">
            {hora(e.ini!)} às {hora(e.fim!)}
            {e.onde && `, ${e.onde.slice(0, 60)}`}
          </span>
        )}
      </button>
    </div>
  )
}

/** O que se sabe de um compromisso, e o caminho até onde ele mora */
function Ver({ e, hoje, abre, aoFechar }: { e: Evento; hoje: Dia; abre: (t: Rascunho) => void; aoFechar: () => void }) {
  const t = (x: number) => horaFalada(horaDe(x))
  const quando = e.ini === undefined ? dataFalada(e.dia) : e.de ? `${dataFalada(isoDe(new Date(e.de)))}, ${t(e.de)} às ${t(e.ate!)}` : `${dataFalada(e.dia)}, ${hora(e.ini)} às ${hora(e.fim!)}`
  const onde = e.tipo === 'treino' ? 'Abrir o treino' : e.tipo === 'atende' ? 'Abrir o atendimento' : 'Abrir no Caderno'
  return (
    <Dialogo titulo={e.titulo} aoFechar={aoFechar}>
      <p>{quando}</p>
      {e.mat && (
        <p className="mt-2 flex items-center gap-2">
          <Ponto /> {e.mat}
        </p>
      )}
      {e.onde && (
        <p className="mt-2 flex items-start gap-2 text-ink2">
          {e.tipo === 'treino' || e.tipo === 'atende' ? null : <MapPin size={18} aria-hidden className="mt-0.5 flex-none" />}
          <span className="min-w-0 wrap-anywhere">{e.onde}</span>
        </p>
      )}
      {e.feito && <p className="mt-2 text-ink2">Já foi feito.</p>}
      <p className="mt-5 flex flex-wrap gap-2">
        <Botao jeito="cheio" onClick={() => (aoFechar(), ir(e.vai!))}>
          {onde}
        </Botao>
        {e.tipo !== 'treino' && e.dia >= hoje && (
          <Botao
            onClick={() => {
              aoFechar()
              abre({ titulo: '', vence: e.dia > hoje ? somaDias(e.dia, -1) : hoje, detalhe: `Para: ${e.titulo}` })
            }}
          >
            Criar tarefa para isso
          </Botao>
        )}
      </p>
    </Dialogo>
  )
}

/** De quando são as aulas e até onde elas vão: quem lê o Google Agenda é o caderno online */
function Fonte({ cad, de, ate }: { cad: Resumo | null; de: Dia; ate: Dia }) {
  const g = cad?.agenda
  const link = (t: string) => (
    <a href="#/faculdade/agenda" className="-my-2 inline-flex min-h-9 items-center underline underline-offset-3">
      {t}
    </a>
  )
  const leu = g?.em ? isoDe(new Date(g.em)) : ''
  return (
    <p className="py-1.5 text-[13.5px] leading-snug text-ink2">
      {!cad?.aulas.length && !g?.em ? (
        <>O Google Agenda chega aqui pelo {link('Caderno')}.</>
      ) : g?.em && (de < isoDe(new Date(g.de)) || ate > isoDe(new Date(g.ate - 6e4))) ? (
        <>
          O Google Agenda foi lido só de {dataCurta(isoDe(new Date(g.de)))} a {dataCurta(isoDe(new Date(g.ate - 6e4)))}.
        </>
      ) : g?.em ? (
        <>
          Google Agenda lido em {dataCurta(leu)}, às {horaFalada(horaDe(g.em))}.
        </>
      ) : null}
    </p>
  )
}

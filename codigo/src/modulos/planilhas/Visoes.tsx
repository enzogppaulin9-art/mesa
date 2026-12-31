import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { diaDaSemana, dataDe, dataFalada, maiuscula, somaDias, somaMeses, type Dia } from '../../dados/datas'
import type { Coluna, Visao } from '../../dados/esquema'
import type { Aberta } from '../../dados/useMotor'
import { colTitulo, Data, Erro, mostrar, type Motor } from '../../motor/base'
import { quantos } from '../../motor/texto'
import { Tracado } from '../../ui/graficos'
import { Botao, Dialogo, Lista, Nada, SoIcone } from '../../ui/ui'
import { mudarCelula, novaLinha } from './acoes'
import { Mostra } from './campos'

export interface PropsVisao {
  a: Aberta
  visao: Visao
  L: number[]
  colunas: Coluna[]
  abrirLinha: (id: string) => void
  criar: (v?: Parameters<typeof novaLinha>[1]) => void
}
const vazio = (m: Motor, b: string, i: number, c: Coluna) => {
  const v = m.valor(b, i, c.id)
  return v === null || v === '' || v === false
}

/** Um cartão com o nome da linha e até três campos preenchidos */
function Cartao({ m, b, i, C, abrir, sem = [], max = 3, ...p }: { m: Motor; b: string; i: number; C: Coluna[]; abrir: () => void; sem?: (string | undefined)[]; max?: number } & Omit<React.HTMLAttributes<HTMLButtonElement>, 'color'> & { draggable?: boolean }) {
  const t = colTitulo(m.P.get(b)!.base)
  const mais = C.filter(c => c.id !== t.id && !sem.includes(c.id) && !vazio(m, b, i, c)).slice(0, max)
  return (
    <button type="button" onClick={abrir} {...p} className="block w-full rounded-xl border border-linha bg-papel p-3 text-left hover:border-tinta">
      <span className="line-clamp-3 font-semibold wrap-anywhere">{m.titulo(b, i) || 'Sem nome'}</span>
      {mais.map(c => (
        <span key={c.id} className="mt-1.5 flex min-w-0 items-baseline gap-2 text-[14.5px]">
          <span className="max-w-[40%] flex-none truncate text-ink2">{c.nome}</span>
          <span className="flex min-w-0 flex-1 *:max-w-full">
            <Mostra m={m} b={b} i={i} c={c} />
          </span>
        </span>
      ))}
    </button>
  )
}

// ---- quadro ----
export function Quadro({ a, visao, L, colunas, abrirLinha, criar }: PropsVisao) {
  const { motor: m, p } = a
  const c = p.base.colunas.find(k => k.id === visao.por && ['escolha', 'caixa'].includes(k.tipo)) ?? p.base.colunas.find(k => k.tipo === 'escolha') ?? p.base.colunas.find(k => k.tipo === 'caixa')
  const [sobre, poeSobre] = useState<string | null>(null)
  if (!c) return <Nada>O quadro precisa de uma coluna do tipo Escolha, como Situação. Crie uma na visão de tabela.</Nada>
  const pilhas = [...(c.tipo === 'caixa' ? [{ id: '', nome: `${c.nome}: não`, cor: 0 }, { id: 'sim', nome: `${c.nome}: sim`, cor: 1 }] : [{ id: '', nome: `Sem ${c.nome.toLowerCase()}`, cor: -1 }, ...(c.opcoes ?? [])])]
  const G = new Map(pilhas.map(o => [o.id, [] as number[]]))
  for (const i of L) {
    const x = p.linhas[i]!.v[c.id]
    ;(G.get(x === true ? 'sim' : typeof x === 'string' ? x : '') ?? G.get('')!).push(i)
  }
  const para = (id: string, o: string) => fazer(mudarCelula(id, c.id, c.tipo === 'caixa' ? (o ? true : undefined) : o || undefined))
  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 md:mx-0 md:px-0">
      {pilhas.filter(o => o.id || G.get('')!.length).map(o => {
        const I = G.get(o.id)!
        return (
          <section
            key={o.id}
            aria-label={o.nome}
            onDragOver={e => {
              e.preventDefault()
              poeSobre(o.id)
            }}
            onDragLeave={() => poeSobre(s => (s === o.id ? null : s))}
            onDrop={e => {
              e.preventDefault()
              poeSobre(null)
              const id = e.dataTransfer.getData('text/linha')
              if (id) para(id, o.id)
            }}
            className={`w-[min(300px,82vw)] flex-none snap-start rounded-2xl p-2.5 ${sobre === o.id ? 'bg-forte' : 'bg-suave'}`}
          >
            <h3 className="flex min-h-9 items-center gap-2 px-1 font-sans text-[16px] font-bold">
              {o.cor >= 0 && <i aria-hidden className="size-2.5 rounded-[4px]" style={{ background: `var(--m${o.cor})` }} />}
              <span className="min-w-0 truncate">{o.nome}</span>
              <span className="font-normal text-ink2">{I.length}</span>
            </h3>
            <Pilha I={I} item={i => (
              <li key={p.linhas[i]!.id}>
                <Cartao m={m} b={p.id} i={i} C={colunas} sem={[c.id]} abrir={() => abrirLinha(p.linhas[i]!.id)} draggable onDragStart={e => e.dataTransfer.setData('text/linha', p.linhas[i]!.id)} />
                {/* No toque, arrastar é difícil: a troca de pilha também fica aqui */}
                <select aria-label={`Mover ${m.titulo(p.id, i) || 'linha'} para`} value={o.id} onChange={e => para(p.linhas[i]!.id, e.target.value)} className="mt-1 min-h-10 w-full rounded-lg bg-transparent px-2 text-[15px]! text-ink2 md:hidden">
                  {pilhas.map(x => (
                    <option key={x.id} value={x.id}>
                      {x.id === o.id ? 'Mover para…' : x.nome}
                    </option>
                  ))}
                </select>
              </li>
            )} />
            <button type="button" onClick={() => criar(o.id ? { [c.id]: c.tipo === 'caixa' ? true : o.id } : {})} className="mt-2 flex min-h-11 w-full items-center gap-2 rounded-xl px-2 font-semibold text-tinta hover:bg-forte">
              <Plus size={18} aria-hidden /> Nova
            </button>
          </section>
        )
      })}
    </div>
  )
}
function Pilha({ I, item }: { I: number[]; item: (i: number) => React.ReactNode }) {
  const [n, poe] = useState(30)
  return (
    <>
      <ul className="grid gap-2">{I.slice(0, n).map(item)}</ul>
      {I.length > n && (
        <Botao className="mt-2 w-full bg-papel!" onClick={() => poe(n + 60)}>
          Mostrar mais ({I.length - n})
        </Botao>
      )}
    </>
  )
}

// ---- calendário ----
const diaDe = (m: Motor, b: string, i: number, c: Coluna): Dia | null => {
  const v = m.valor(b, i, c.id)
  return v instanceof Data ? v.iso : typeof v === 'number' && c.fmt === 'data' && v > 366 ? new Data(v).iso : null
}
export const colunasData = (C: Coluna[]) => C.filter(c => c.tipo === 'data' || c.fmt === 'data')
const SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
export function Calendario({ a, visao, L, colunas, abrirLinha, criar }: PropsVisao) {
  const { motor: m, p } = a
  const hoje = useHoje()
  const [mes, poeMes] = useState(() => hoje.slice(0, 8) + '01')
  const [dia, poeDia] = useState<Dia | null>(null)
  const c = p.base.colunas.find(k => k.id === visao.por && (k.tipo === 'data' || k.fmt === 'data')) ?? colunasData(p.base.colunas)[0]
  const status = p.base.colunas.find(k => k.tipo === 'escolha')
  const D = useMemo(() => {
    const D = new Map<Dia, number[]>()
    if (c)
      for (const i of L) {
        const d = diaDe(m, p.id, i, c)
        if (d) D.set(d, [...(D.get(d) ?? []), i])
      }
    return D
  }, [L, m, c?.id])
  if (!c) return <Nada>O calendário precisa de uma coluna do tipo Data. Crie uma na visão de tabela.</Nada>
  const ini = somaDias(mes, -((diaDaSemana(mes) + 6) % 7))
  const fim = somaMeses(mes, 1)
  const semanas = Math.ceil(((Date.parse(fim) - Date.parse(ini)) / 864e5) / 7)
  const cor = (i: number) => {
    const o = status?.opcoes?.find(o => o.id === p.linhas[i]!.v[status.id])
    return o ? `var(--m${o.cor})` : 'var(--ink2)'
  }
  const noDia = dia ? (D.get(dia) ?? []) : []
  return (
    <>
      <header className="mb-2 flex items-center gap-1">
        <h3 className="mr-auto text-xl font-bold" aria-live="polite">
          {maiuscula(new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(dataDe(mes)))}
        </h3>
        {mes.slice(0, 7) !== hoje.slice(0, 7) && <Botao onClick={() => poeMes(hoje.slice(0, 8) + '01')}>Hoje</Botao>}
        <SoIcone rotulo="Mês anterior" onClick={() => poeMes(somaMeses(mes, -1))}>
          <ChevronLeft size={22} aria-hidden />
        </SoIcone>
        <SoIcone rotulo="Próximo mês" onClick={() => poeMes(fim)}>
          <ChevronRight size={22} aria-hidden />
        </SoIcone>
      </header>
      <div className="-mx-4 grid grid-cols-7 border-y border-linha md:mx-0 md:rounded-xl md:border">
        {SEMANA.map(s => (
          <span key={s} aria-hidden className="border-b border-linha bg-suave py-1.5 text-center text-[14px] font-semibold text-ink2">
            {s}
          </span>
        ))}
        {Array.from({ length: semanas * 7 }, (_, k) => {
          const d = somaDias(ini, k)
          const I = D.get(d) ?? []
          const fora = d.slice(0, 7) !== mes.slice(0, 7)
          return (
            <button
              type="button"
              key={d}
              onClick={() => poeDia(d)}
              aria-label={`${dataFalada(d)}: ${quantos(I.length, 'linha', 'linhas')}`}
              className={`flex min-h-[74px] min-w-0 flex-col items-stretch gap-1 border-linha p-1 text-left hover:bg-suave md:min-h-[112px] md:p-1.5 ${k % 7 < 6 ? 'border-r' : ''} ${k < (semanas - 1) * 7 ? 'border-b' : ''}`}
            >
              <span className={`grid size-7 place-items-center self-start rounded-full text-[15px] tabular-nums ${d === hoje ? 'bg-acento font-bold text-sobre' : fora ? 'text-ink2' : 'font-semibold'}`}>{+d.slice(8)}</span>
              <span className="flex flex-wrap gap-1 md:hidden">
                {I.slice(0, 6).map(i => (
                  <i key={i} className="size-2 rounded-[3px]" style={{ background: cor(i) }} />
                ))}
              </span>
              <span className="hidden min-w-0 flex-col gap-0.5 md:flex">
                {I.slice(0, 3).map(i => (
                  <span key={i} className="flex min-w-0 items-center gap-1.5 text-[14px]">
                    <i className="size-2 flex-none rounded-[3px]" style={{ background: cor(i) }} />
                    <span className="truncate">{m.titulo(p.id, i) || 'Sem nome'}</span>
                  </span>
                ))}
                {I.length > 3 && <span className="text-[14px] text-ink2">mais {I.length - 3}</span>}
              </span>
            </button>
          )
        })}
      </div>
      {dia && (
        <Dialogo titulo={dataFalada(dia)} aoFechar={() => poeDia(null)}>
          {noDia.length ? (
            <ul className="grid gap-2">
              {noDia.map(i => (
                <li key={i}>
                  <Cartao m={m} b={p.id} i={i} C={colunas} sem={[c.id]} abrir={() => abrirLinha(p.linhas[i]!.id)} />
                </li>
              ))}
            </ul>
          ) : (
            <Nada>Nada neste dia.</Nada>
          )}
          {c.tipo === 'data' && (
            <Botao
              jeito="cheio"
              className="mt-4 w-full"
              onClick={() => {
                criar({ [c.id]: dia })
                poeDia(null)
              }}
            >
              <Plus size={18} aria-hidden /> Nova linha neste dia
            </Botao>
          )}
        </Dialogo>
      )}
    </>
  )
}

// ---- galeria ----
export function Galeria({ a, L, colunas, abrirLinha }: PropsVisao) {
  const { motor: m, p } = a
  return (
    <div className="[&_ul]:grid [&_ul]:grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] [&_ul]:gap-3">
      <Lista
        L={L}
        passo={60}
        item={i => (
          <li key={p.linhas[i]!.id} className="*:h-full">
            <Cartao m={m} b={p.id} i={i} C={colunas} max={6} abrir={() => abrirLinha(p.linhas[i]!.id)} />
          </li>
        )}
      />
    </div>
  )
}

// ---- gráfico ----
type Graf = NonNullable<Visao['grafico']>
export const OPERA: Record<Graf['op'], string> = { conta: 'Quantas linhas', soma: 'Soma', media: 'Média', min: 'Menor valor', max: 'Maior valor' }
export const numericas = (C: Coluna[]) => C.filter(c => ['numero', 'moeda', 'formula', 'resumo'].includes(c.tipo))
export function graficoPadrao(C: Coluna[]): Graf {
  const d = colunasData(C)[0]
  const n = C.find(c => c.tipo === 'moeda') ?? C.find(c => c.tipo === 'numero')
  return { forma: d ? 'linha' : 'barras', x: (d ?? C.find(c => c.tipo === 'escolha') ?? C[0]!).id, y: n?.id, op: n ? 'soma' : 'conta' }
}
/** Datas viram dia, semana ou mês, conforme o tamanho do período */
function pontos(a: Aberta, L: number[], g: Graf): { P: { k: string; nome: string; v: number }[]; porData: boolean; passo: string } {
  const { motor: m, p } = a
  const x = m.coluna(p.id, g.x)
  const y = g.op === 'conta' ? undefined : m.coluna(p.id, g.y ?? '')
  if (!x || (g.op !== 'conta' && !y)) return { P: [], porData: false, passo: '' }
  const porData = x.tipo === 'data' || x.fmt === 'data'
  const G = new Map<string, number[]>()
  const poe = (k: string, i: number) => {
    const n = y ? m.valor(p.id, i, y.id) : 1
    if (typeof n !== 'number') return
    const l = G.get(k)
    if (l) l.push(n)
    else G.set(k, [n])
  }
  let passo = 'dia'
  const nomes = new Map<string, string>()
  if (porData) {
    const D = L.flatMap(i => {
      const d = diaDe(m, p.id, i, x)
      return d ? [[d, i] as const] : []
    })
    const S = D.map(d => d[0]).sort()
    const dias = S.length ? (Date.parse(S.at(-1)!) - Date.parse(S[0]!)) / 864e5 : 0
    passo = dias > 550 ? 'mês' : dias > 75 ? 'semana' : 'dia'
    for (const [d, i] of D) poe(passo === 'mês' ? d.slice(0, 7) + '-01' : passo === 'semana' ? somaDias(d, -((diaDaSemana(d) + 6) % 7)) : d, i)
  } else
    for (const i of L) {
      if (x.tipo === 'varias') {
        for (const id of (p.linhas[i]!.v[x.id] as string[] | undefined) ?? []) nomes.set(id, x.opcoes?.find(o => o.id === id)?.nome ?? ''), poe(id, i)
        continue
      }
      const v = m.valor(p.id, i, x.id)
      const k = v instanceof Erro ? '' : mostrar(v, x)
      nomes.set(k, k || 'Vazio')
      poe(k, i)
    }
  const junta = (V: number[]) => (g.op === 'conta' ? V.length : g.op === 'soma' ? V.reduce((s, n) => s + n, 0) : g.op === 'media' ? V.reduce((s, n) => s + n, 0) / V.length : g.op === 'min' ? Math.min(...V) : Math.max(...V))
  let P = [...G].map(([k, V]) => ({ k, nome: nomes.get(k) ?? k, v: junta(V) }))
  if (porData) P.sort((a, b) => (a.k < b.k ? -1 : 1))
  else if (x.tipo === 'escolha') {
    const pos = new Map(x.opcoes?.map((o, i) => [o.nome, i]))
    P.sort((a, b) => (pos.get(a.k) ?? 999) - (pos.get(b.k) ?? 999))
  } else if (x.tipo !== 'numero' && x.tipo !== 'formula') P.sort((a, b) => b.v - a.v)
  if (!porData && P.length > 24) {
    const r = P.slice(23)
    P = [...P.slice(0, 23), ...(g.op === 'soma' || g.op === 'conta' ? [{ k: '~', nome: `Outros ${r.length}`, v: r.reduce((s, x) => s + x.v, 0) }] : [])]
  }
  return { P, porData, passo }
}
export function Grafico({ a, visao, L }: PropsVisao) {
  const { motor: m, p } = a
  const g = visao.grafico ?? graficoPadrao(p.base.colunas)
  const { P, porData, passo } = useMemo(() => pontos(a, L, g), [a, L, visao])
  const y = g.op === 'conta' ? undefined : m.coluna(p.id, g.y ?? '')
  const x = m.coluna(p.id, g.x)
  const fala = (n: number) => (y ? mostrar(n, { ...y, casas: y.casas ?? (y.tipo === 'moeda' ? undefined : 2) }) : n.toLocaleString('pt-BR'))
  const curto = (n: number) => (y?.fmt === 'porcento' ? `${(n * 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%` : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n))
  const rotulo = (k: string) => (porData ? (passo === 'mês' ? new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit' }).format(dataDe(k)) : `${k.slice(8)}/${k.slice(5, 7)}`) : k)
  const nome = (q: (typeof P)[number]) => (porData ? (passo === 'semana' ? `Semana de ${rotulo(q.k)}` : passo === 'mês' ? rotulo(q.k) : dataFalada(q.k)) : q.nome)
  const titulo = `${OPERA[g.op]}${y ? ` de ${y.nome}` : ''} por ${porData ? passo : (x?.nome ?? '')}`
  if (!P.length)
    return (
      <Nada>Ainda não há valores para desenhar. Confira as colunas do gráfico em “Opções da visão”.</Nada>
    )
  return (
    <Tracado
      P={P.map(q => ({ ...q, nome: nome(q) }))}
      forma={g.forma === 'barras' && !porData ? 'deitado' : g.forma}
      titulo={titulo}
      fala={fala}
      curto={curto}
      rotulo={q => rotulo(q.k)}
      colunas={[porData ? maiuscula(passo) : (x?.nome ?? ''), y?.nome ?? 'Linhas']}
    />
  )
}

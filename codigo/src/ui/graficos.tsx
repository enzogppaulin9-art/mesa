import { useEffect, useRef, useState } from 'react'
import { quantos } from '../motor/texto'

/* Os gráficos da Mesa: uma série só, na cor principal, com a tabela dos valores embaixo */
export interface PontoG {
  k: string
  nome: string
  v: number
}
const passoBom = (max: number) => {
  const e = 10 ** Math.floor(Math.log10(max || 1))
  return [1, 2, 2.5, 5, 10].map(k => k * e).find(k => max / k <= 4.2) ?? 10 * e
}


export interface PropsTracado {
  P: PontoG[]
  forma: 'barras' | 'linha' | 'deitado'
  titulo: string
  /** O valor por extenso e na régua do lado */
  fala: (n: number) => string
  curto?: (n: number) => string
  /** O que cabe embaixo de cada ponto */
  rotulo?: (p: PontoG) => string
  /** Cabeçalho da tabela: o que é cada ponto e o que é o valor */
  colunas: [string, string]
  /** Falso quando o zero não diz nada, como no ritmo de corrida */
  deZero?: boolean
  /** Nas barras deitadas, tocar em uma delas */
  aoTocar?: (p: PontoG) => void
  altura?: number
  className?: string
}
export function Tracado({ P, forma, titulo, fala, curto = fala, rotulo = q => q.nome, colunas, deZero = true, aoTocar, altura = 300, className }: PropsTracado) {
  const r = useRef<HTMLDivElement>(null)
  const [W, poeW] = useState(640)
  const [em, poeEm] = useState<number | null>(null)
  useEffect(() => {
    const o = new ResizeObserver(([e]) => poeW(Math.max(200, e!.contentRect.width)))
    if (r.current) o.observe(r.current)
    return () => o.disconnect()
  }, [])
  if (!P.length) return null
  const V = P.map(q => q.v)
  const min = deZero ? Math.min(0, ...V) : Math.min(...V)
  const max = deZero ? Math.max(0, ...V) : Math.max(...V)
  const e = passoBom(max - min || 1)
  const lo = Math.floor(min / e) * e
  const hi = Math.max(Math.ceil(max / e) * e, lo + e)
  return (
    <figure ref={r} className={className}>
      <figcaption className="mb-3 text-lg font-bold">{titulo}</figcaption>
      {forma === 'deitado' ? (
        <Deitado P={P} lo={min} hi={max} W={W} fala={fala} aoTocar={aoTocar} />
      ) : (
        (() => {
          const H = altura
          const esq = 12 + Math.max(...[lo, hi].map(v => curto(v).length)) * 8
          const topo = 22
          const base = H - 30
          const Y = (v: number) => base - ((v - lo) / (hi - lo)) * (base - topo)
          const larg = (W - esq - 12) / P.length
          const X = (i: number) => esq + larg * (i + 0.5)
          const marcas = Array.from({ length: Math.round((hi - lo) / e) + 1 }, (_, i) => lo + i * e)
          const cada = Math.ceil(P.length / Math.max(2, Math.floor((W - esq) / 64)))
          const s = em !== null ? P[em] : undefined
          const barra = Math.min(24, Math.max(2, larg - 2))
          return (
            <div className="relative">
              <svg
                width={W}
                height={H}
                role="img"
                tabIndex={0}
                aria-label={`${titulo}. ${quantos(P.length, 'ponto', 'pontos')}, de ${fala(Math.min(...P.map(q => q.v)))} a ${fala(Math.max(...P.map(q => q.v)))}. Os valores estão na tabela abaixo.`}
                className="touch-pan-y"
                onPointerMove={ev => poeEm(Math.min(P.length - 1, Math.max(0, Math.floor((ev.nativeEvent.offsetX - esq) / larg))))}
                onPointerLeave={() => poeEm(null)}
                onKeyDown={ev => {
                  const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0
                  if (d) ev.preventDefault(), poeEm(i => Math.min(P.length - 1, Math.max(0, (i ?? (d > 0 ? -1 : P.length)) + d)))
                }}
                onBlur={() => poeEm(null)}
              >
                {marcas.map(v => (
                  <g key={v}>
                    <line x1={esq} x2={W - 4} y1={Y(v)} y2={Y(v)} stroke="var(--linha)" strokeWidth={v === 0 ? 1.5 : 1} />
                    <text x={esq - 8} y={Y(v) + 4.5} textAnchor="end" fontSize={14} fill="var(--ink2)">
                      {curto(v)}
                    </text>
                  </g>
                ))}
                {P.map((q, i) =>
                  i % cada === 0 && (i + cada <= P.length || i === P.length - 1) ? (
                    <text key={q.k} x={X(i)} y={H - 8} textAnchor="middle" fontSize={14} fill="var(--ink2)">
                      {rotulo(q)}
                    </text>
                  ) : null,
                )}
                {s && <line x1={X(em!)} x2={X(em!)} y1={topo} y2={base} stroke="var(--ink2)" strokeWidth={1} />}
                {forma === 'linha' ? (
                  <>
                    <path d={P.map((q, i) => `${i ? 'L' : 'M'}${X(i)},${Y(q.v)}`).join('')} fill="none" stroke="var(--acento)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                    {P.map((q, i) => (i === em || i === P.length - 1 || P.length <= 14 ? <circle key={q.k} cx={X(i)} cy={Y(q.v)} r={i === em ? 6 : 4} fill="var(--acento)" stroke="var(--papel)" strokeWidth={2} /> : null))}
                    <text x={Math.min(W - 6, X(P.length - 1))} y={Math.max(16, Y(P.at(-1)!.v) - 12)} textAnchor="end" fontSize={15} fontWeight={700} fill="var(--ink)">
                      {fala(P.at(-1)!.v)}
                    </text>
                  </>
                ) : (
                  P.map((q, i) => {
                    const h = Math.abs(Y(q.v) - Y(0))
                    const rr = Math.min(4, h, barra / 2)
                    const cima = q.v >= 0
                    const x0 = X(i) - barra / 2
                    const y0 = Y(0)
                    const y1 = Y(q.v)
                    const k = cima ? 1 : -1
                    return <path key={q.k} opacity={em === null || em === i ? 1 : 0.55} fill="var(--acento)" d={`M${x0},${y0}V${y1 + k * rr}Q${x0},${y1} ${x0 + rr},${y1}H${x0 + barra - rr}Q${x0 + barra},${y1} ${x0 + barra},${y1 + k * rr}V${y0}Z`} />
                  })
                )}
              </svg>
              {s && (
                <p role="status" className="pointer-events-none absolute top-0 z-10 rounded-lg bg-ink px-3 py-1.5 text-[14.5px] text-papel shadow-lg" style={X(em!) > W / 2 ? { right: W - X(em!) + 12 } : { left: X(em!) + 12 }}>
                  <b className="block text-[16px] tabular-nums">{fala(s.v)}</b>
                  {s.nome}
                </p>
              )}
            </div>
          )
        })()
      )}
      <details className="mt-3">
        <summary className="flex min-h-10 items-center font-semibold text-tinta">Ver os valores em tabela</summary>
        <table className="w-full max-w-lg text-left">
          <thead>
            <tr className="border-b border-linha">
              <th className="py-1.5 pr-3 font-semibold">{colunas[0]}</th>
              <th className="py-1.5 text-right font-semibold">{colunas[1]}</th>
            </tr>
          </thead>
          <tbody>
            {P.map(q => (
              <tr key={q.k} className="border-b border-linha last:border-0">
                <td className="py-1.5 pr-3 wrap-anywhere">{q.nome}</td>
                <td className="py-1.5 text-right tabular-nums">{fala(q.v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
/** Barras deitadas: cabem nomes compridos sem inclinar o texto */
function Deitado({ P, lo, hi, W, fala, aoTocar }: { aoTocar?: (p: PontoG) => void; P: { k: string; nome: string; v: number }[]; lo: number; hi: number; W: number; fala: (n: number) => string }) {
  const nomeW = Math.min(200, W * 0.36)
  const valor = Math.max(...P.map(q => fala(q.v).length)) * 8.6 + 14
  const larg = Math.max(40, W - nomeW - valor)
  const zero = ((0 - lo) / (hi - lo || 1)) * larg
  return (
    <ul className="grid gap-0.5">
      {P.map(q => {
        const w = (Math.abs(q.v) / (hi - lo || 1)) * larg
        const X = aoTocar ? 'button' : 'div'
        return (
          <li key={q.k} title={`${q.nome}: ${fala(q.v)}`}>
            <X {...(aoTocar && { type: 'button' as const, onClick: () => aoTocar(q) })} className={`flex w-full items-center rounded-lg text-left hover:bg-suave ${aoTocar ? 'min-h-11' : 'min-h-9'}`}>
            <span className="flex-none truncate pr-3 text-[15px]" style={{ width: nomeW }}>
              {q.nome}
            </span>
            <span className="relative h-5 flex-none" style={{ width: larg }}>
              <i aria-hidden className={`absolute inset-y-0 bg-acento ${q.v < 0 ? 'rounded-l-[4px]' : 'rounded-r-[4px]'}`} style={{ left: q.v < 0 ? zero - w : zero, width: Math.max(q.v ? 2 : 0, w) }} />
            </span>
            <span className="flex-1 pl-2 text-right text-[15px] tabular-nums">{fala(q.v)}</span>
            </X>
          </li>
        )
      })}
    </ul>
  )
}

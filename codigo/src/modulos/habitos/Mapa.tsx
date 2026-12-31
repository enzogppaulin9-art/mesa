import { useEffect, useRef, useState } from 'react'
import { dataFalada, diasEntre, maiuscula, mesCurto, segunda, somaDias, type Dia } from '../../dados/datas'

export interface NoMapa {
  /** De 0 a 1; null quando nada era esperado */
  v: number | null
  descanso?: boolean
  diz: string
}
const TONS = [0.25, 0.5, 0.75, 1]
const cor = (v: number) => `color-mix(in oklab, var(--acento) ${Math.round((TONS.find(t => v <= t + 1e-9) ?? 1) * 100)}%, var(--papel))`

/** Um quadrado por dia, uma coluna por semana. Tocar ou usar as setas diz o que houve no dia */
export function Mapa({ titulo, hoje, dia, inteiro = false }: { titulo: string; hoje: Dia; dia: (d: Dia) => NoMapa; inteiro?: boolean }) {
  const r = useRef<HTMLDivElement>(null)
  const [W, poeW] = useState(340)
  const [em, poeEm] = useState<Dia>(hoje)
  useEffect(() => {
    const o = new ResizeObserver(([e]) => poeW(Math.max(240, e!.contentRect.width)))
    if (r.current) o.observe(r.current)
    return () => o.disconnect()
  }, [])
  const esq = 34
  const topo = 22
  const n = Math.min(53, Math.max(8, Math.floor((W - esq) / 16)))
  const p = Math.min(20, (W - esq) / n)
  const q = p - 2.5
  const de = somaDias(segunda(hoje), -7 * (n - 1))
  const H = topo + p * 7
  const anda = (d: Dia) => poeEm(d < de ? de : d > hoje ? hoje : d)
  const x = dia(em)
  let ultimo = -9
  const meses = Array.from({ length: n }, (_, i) => somaDias(de, i * 7)).flatMap((s, i) => {
    const novo = i === 0 || s.slice(5, 7) !== somaDias(s, -7).slice(5, 7)
    if (!novo || (i - ultimo) * p < 40 || (n - i) * p < 30) return []
    ultimo = i
    return [{ i, s }]
  })
  return (
    <figure ref={r} className="vidro mb-4 p-4">
      <figcaption className="mb-2 text-lg font-bold">{titulo}</figcaption>
      <svg
        width={W}
        height={H}
        role="img"
        tabIndex={0}
        aria-label={`${titulo}, desde ${dataFalada(de)}. Use as setas para andar pelos dias.`}
        className="block touch-pan-y"
        onPointerDown={e => {
          const { offsetX: a, offsetY: b } = e.nativeEvent
          const s = Math.min(n - 1, Math.max(0, Math.floor((a - esq) / p)))
          anda(somaDias(de, s * 7 + Math.min(6, Math.max(0, Math.floor((b - topo) / p)))))
        }}
        onPointerMove={e => {
          if (e.pointerType !== 'mouse') return
          const { offsetX: a, offsetY: b } = e.nativeEvent
          if (a > esq && b > topo) anda(somaDias(de, Math.floor((a - esq) / p) * 7 + Math.min(6, Math.floor((b - topo) / p))))
        }}
        onKeyDown={e => {
          const k = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key]
          if (k) e.preventDefault(), anda(somaDias(em, k))
        }}
      >
        {meses.map(({ i, s }) => (
          <text key={s} x={esq + i * p} y={14} fontSize={14} fill="var(--ink2)">
            {mesCurto(s)}
          </text>
        ))}
        {['seg', '', 'qua', '', 'sex', '', 'dom'].map((t, i) => (
          <text key={i} x={0} y={topo + i * p + q / 2 + 5} fontSize={14} fill="var(--ink2)">
            {t}
          </text>
        ))}
        {Array.from({ length: diasEntre(de, hoje) + 1 }, (_, i) => {
          const d = somaDias(de, i)
          const z = dia(d)
          const X = esq + Math.floor(i / 7) * p
          const Y = topo + (i % 7) * p
          const c = { x: X, y: Y, width: q, height: q, rx: 3 }
          return (
            <g key={d}>
              {z.v !== null && z.v > 0 ? (
                <rect {...c} fill={cor(z.v)} />
              ) : z.descanso ? (
                <rect {...c} x={X + 1} y={Y + 1} width={q - 2} height={q - 2} fill="none" stroke="var(--ink2)" strokeWidth={1.5} strokeDasharray="2.5 2" />
              ) : (
                <rect {...c} fill={z.v === null ? 'var(--suave)' : 'var(--linha)'} />
              )}
              {d === em && <rect {...c} x={X - 1} y={Y - 1} width={q + 2} height={q + 2} rx={4} fill="none" stroke="var(--ink)" strokeWidth={2} />}
            </g>
          )
        })}
      </svg>
      <p role="status" className="mt-2 min-h-12 wrap-anywhere">
        <b className="font-semibold">{maiuscula(dataFalada(em))}:</b> {x.diz}
      </p>
      <p aria-hidden className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14.5px] text-ink2">
        {(
          [
            ['Não feito', { background: 'var(--linha)' }],
            ...(inteiro ? [] : [['Uma parte', { background: cor(0.5) }]]),
            ['Feito', { background: cor(1) }],
            ['Descanso', { border: '1.5px dashed var(--ink2)' }],
          ] as [string, object][]
        ).map(([t, s]) => (
          <span key={t} className="inline-flex items-center gap-1.5">
            <i className="inline-block size-3.5 rounded-[3px]" style={s} />
            {t}
          </span>
        ))}
      </p>
    </figure>
  )
}

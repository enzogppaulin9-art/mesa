import { ChevronDown, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

type Jeito = 'cheio' | 'leve' | 'vidro' | 'pes' | 'texto' | 'risco'
const JEITO: Record<Jeito, string> = {
  cheio: 'bg-acento text-sobre hover:brightness-110',
  leve: 'leve text-ink hover:bg-forte',
  vidro: 'vidro text-ink hover:brightness-110',
  pes: 'bg-ink text-papel hover:opacity-90',
  texto: 'rounded-lg! text-tinta underline underline-offset-4 px-1!',
  risco: 'text-alerta hover:bg-suave',
}
export function Botao({ jeito = 'leve', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { jeito?: Jeito }) {
  return (
    <button
      type="button"
      {...p}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-transparent px-4 font-semibold transition-colors disabled:opacity-50 ${JEITO[jeito]} ${className}`}
    />
  )
}
export function SoIcone({ rotulo, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { rotulo: string }) {
  return <button type="button" aria-label={rotulo} title={rotulo} {...p} className={`grid size-11 flex-none place-items-center rounded-full text-ink2 hover:bg-suave hover:text-ink ${className}`} />
}

/** Uma escolha entre poucas opções, lado a lado */
/** A seta de um summary: diz que ali abre mais coisa */
export const Seta = () => <ChevronDown size={20} aria-hidden className="ml-1.5 flex-none text-ink2 transition-transform in-open:rotate-180" />

export function Escolha<T extends string>({ rotulo, valor, opcoes, muda, className = '' }: { rotulo: string; valor: T; opcoes: [T, string][]; muda: (v: T) => void; className?: string }) {
  const nome = useId()
  return (
    <div role="radiogroup" aria-label={rotulo} className={`leve flex gap-1 rounded-full border p-1 ${className}`}>
      {opcoes.map(([v, t]) => (
        <label key={v} className={`flex min-h-10 flex-1 items-center justify-center rounded-full px-1 text-center font-semibold min-[380px]:px-3 has-focus-visible:outline-3 has-focus-visible:outline-tinta ${v === valor ? 'bg-acento text-sobre' : 'text-ink2'}`}>
          <input type="radio" name={nome} checked={v === valor} onChange={() => muda(v)} className="sr-only" />
          {t}
        </label>
      ))}
    </div>
  )
}

export function Dialogo({ titulo, aoFechar, children, alto = false }: { titulo: string; aoFechar: () => void; children: ReactNode; alto?: boolean }) {
  const r = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = r.current!
    if (!d.open) d.showModal()
    // O foco inicial é do campo principal, quando houver um
    d.querySelector<HTMLElement>('[data-foco]')?.focus()
  }, [])
  return (
    <dialog
      ref={r}
      aria-labelledby={id}
      onClose={aoFechar}
      onPointerDown={e => e.target === r.current && r.current.close()}
      className={`w-[min(560px,100vw)] max-w-none rounded-3xl border border-linha bg-papel p-0 max-md:border-x-0 max-md:border-b-0 max-md:mb-(--teclado) max-md:rounded-b-none ${alto ? 'md:mt-[12vh]' : ''}`}
    >
      <div className="flex max-h-[calc((100dvh-var(--teclado))*0.92)] flex-col">
        <header className="flex items-center justify-between gap-3 py-2 pr-2 pl-5">
          <h2 id={id} className="line-clamp-2 min-w-0 text-xl font-bold wrap-anywhere">
            {titulo}
          </h2>
          <SoIcone rotulo="Fechar" onClick={() => r.current?.close()}>
            <X size={22} aria-hidden />
          </SoIcone>
        </header>
        <div className="overflow-y-auto px-5 pt-1 pb-[max(20px,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  )
}

export function Rotulo({ t, children }: { t: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[15px] font-semibold">{t}</span>
      {children}
    </label>
  )
}
export function Bloco({ titulo, acao, children, className = '' }: { titulo: string; acao?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={titulo} className={`vidro mb-4 px-4 pt-2 pb-4 md:mb-5 md:px-5 ${className}`}>
      <header className="mb-1 flex min-h-11 items-center justify-between gap-3">
        <h2 className="min-w-0 text-xl font-bold wrap-anywhere">{titulo}</h2>
        {acao}
      </header>
      {children}
    </section>
  )
}
/** O número que resume a tela, grande e no meio, direto sobre a cena. `parte` vai de 0 a 1 e enche a barra */
export function Destaque({ n, diz, parte, sobre, className = '' }: { n: ReactNode; diz: ReactNode; parte?: number; sobre?: string; className?: string }) {
  return (
    <div className={`sobre-cena mb-5 text-center ${className}`}>
      <p className="font-tit text-[clamp(50px,17vw,84px)] leading-none font-extrabold tabular-nums">{n}</p>
      <p className="mt-1.5 text-[17px] font-medium">{diz}</p>
      {parte !== undefined && <Medida parte={parte} rotulo={sobre ?? 'Andamento'} className="mx-auto mt-3.5 max-w-xl" />}
    </div>
  )
}
/** Barra fina de andamento */
export const Medida = ({ parte, rotulo, className = '' }: { parte: number; rotulo: string; className?: string }) => {
  const p = Math.round(Math.max(0, Math.min(1, parte)) * 100)
  return (
    <div role="progressbar" aria-label={rotulo} aria-valuenow={p} aria-valuemin={0} aria-valuemax={100} className={`h-2 overflow-hidden rounded-full bg-trilho ${className}`}>
      <div className="h-full rounded-full bg-acento transition-[width] duration-300" style={{ width: `${p}%` }} />
    </div>
  )
}
export const Nada = ({ children }: { children: ReactNode }) => <p className="text-ink2">{children}</p>
export const Ponto = ({ cor }: { cor?: number }) => <i aria-hidden className="inline-block size-2.5 flex-none rounded-[4px]" style={{ background: cor === undefined ? 'var(--ink2)' : `var(--m${cor})` }} />

/** Lista comprida em partes, para a tela abrir na hora mesmo com milhares de itens */
export const CARTAO = 'vidro mb-4 px-4 py-1.5'
export function Lista<T>({ L, item, passo = 40, className }: { L: T[]; item: (x: T) => ReactNode; passo?: number; className?: string }) {
  const [n, poe] = useState(passo)
  return (
    <div className={L.length ? className : undefined}>
      <ul>{L.slice(0, n).map(item)}</ul>
      {L.length > n && (
        <Botao className="my-3" onClick={() => poe(n + passo * 3)}>
          Mostrar mais ({L.length - n})
        </Botao>
      )}
    </div>
  )
}

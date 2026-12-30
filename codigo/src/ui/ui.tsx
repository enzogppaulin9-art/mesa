import { ChevronDown, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'

type Jeito = 'cheio' | 'leve' | 'pes' | 'texto' | 'risco'
const JEITO: Record<Jeito, string> = {
  cheio: 'bg-azul text-white hover:brightness-110',
  leve: 'bg-suave text-ink hover:bg-forte',
  pes: 'bg-ink text-papel hover:opacity-90',
  texto: 'text-tinta underline underline-offset-4 px-1!',
  risco: 'text-alerta hover:bg-suave',
}
export function Botao({ jeito = 'leve', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { jeito?: Jeito }) {
  return (
    <button
      type="button"
      {...p}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition-colors disabled:opacity-50 ${JEITO[jeito]} ${className}`}
    />
  )
}
export function SoIcone({ rotulo, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { rotulo: string }) {
  return <button type="button" aria-label={rotulo} title={rotulo} {...p} className={`grid size-11 flex-none place-items-center rounded-xl text-ink2 hover:bg-suave hover:text-ink ${className}`} />
}

/** Uma escolha entre poucas opções, lado a lado */
/** A seta de um summary: diz que ali abre mais coisa */
export const Seta = () => <ChevronDown size={20} aria-hidden className="ml-1.5 flex-none text-ink2 transition-transform in-open:rotate-180" />

export function Escolha<T extends string>({ rotulo, valor, opcoes, muda, className = '' }: { rotulo: string; valor: T; opcoes: [T, string][]; muda: (v: T) => void; className?: string }) {
  const nome = useId()
  return (
    <div role="radiogroup" aria-label={rotulo} className={`flex gap-1 rounded-xl bg-suave p-1 ${className}`}>
      {opcoes.map(([v, t]) => (
        <label key={v} className={`flex min-h-10 flex-1 items-center justify-center rounded-lg px-3 text-center font-semibold has-focus-visible:outline-3 has-focus-visible:outline-tinta ${v === valor ? 'bg-papel text-tinta shadow-sm' : 'text-ink2'}`}>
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
      className={`w-[min(560px,100vw)] max-w-none rounded-2xl bg-papel p-0 max-md:mb-(--teclado) max-md:rounded-b-none ${alto ? 'md:mt-[12vh]' : ''}`}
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
    <section aria-label={titulo} className={`mb-8 ${className}`}>
      <header className="mb-1 flex min-h-11 items-center justify-between gap-3">
        <h2 className="min-w-0 text-xl font-bold wrap-anywhere">{titulo}</h2>
        {acao}
      </header>
      {children}
    </section>
  )
}
export const Nada = ({ children }: { children: ReactNode }) => <p className="text-ink2">{children}</p>
export const Ponto = ({ cor }: { cor?: number }) => <i aria-hidden className="inline-block size-2.5 flex-none rounded-[4px]" style={{ background: cor === undefined ? 'var(--ink2)' : `var(--m${cor})` }} />

/** Lista comprida em partes, para a tela abrir na hora mesmo com milhares de itens */
export function Lista<T>({ L, item, passo = 40 }: { L: T[]; item: (x: T) => ReactNode; passo?: number }) {
  const [n, poe] = useState(passo)
  return (
    <>
      <ul>{L.slice(0, n).map(item)}</ul>
      {L.length > n && (
        <Botao className="mt-3" onClick={() => poe(n + passo * 3)}>
          Mostrar mais ({L.length - n})
        </Botao>
      )}
    </>
  )
}

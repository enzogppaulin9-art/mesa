import { useEffect, useState } from 'react'

/* Recado curto no pé da tela, com um botão de desfazer quando der */
interface Aviso {
  n: number
  texto: string
  botao?: string
  faz?: () => unknown
  /** Um caminho até o que mudou, antes do botão de desfazer */
  ver?: () => unknown
}
let ouvir: (a: Aviso | null) => void = () => {}
let n = 0
export const aviso = (texto: string, botao?: string, faz?: () => unknown, ver?: () => unknown) => ouvir({ n: ++n, texto, botao, faz, ver })

/** Roda uma gravação e conta o resultado. Se falhar, diz que falhou */
export async function fazer(p: Promise<(() => unknown) | unknown>, texto?: string, ver?: () => unknown): Promise<boolean> {
  try {
    const volta = await p
    if (texto) aviso(texto, typeof volta === 'function' ? 'Desfazer' : undefined, typeof volta === 'function' ? () => fazer((volta as () => Promise<unknown>)()) : undefined, ver)
    return true
  } catch (e) {
    console.error(e)
    aviso('Não consegui guardar esta mudança. Tente de novo.')
    return false
  }
}

export function Avisos({ alto }: { alto: boolean }) {
  const [a, poe] = useState<Aviso | null>(null)
  useEffect(() => {
    ouvir = poe
    return () => void (ouvir = () => {})
  }, [])
  useEffect(() => {
    if (!a) return
    const t = setTimeout(() => poe(null), a.botao ? 7000 : 4500)
    return () => clearTimeout(t)
  }, [a])
  return (
    <div role="status" aria-live="polite" className={`pointer-events-none fixed inset-x-3 z-40 flex justify-center md:bottom-6 ${alto ? 'bottom-[calc(150px+env(safe-area-inset-bottom))]' : 'bottom-[calc(80px+env(safe-area-inset-bottom))]'}`}>
      {a && (
        <div key={a.n} className="pointer-events-auto flex max-w-lg items-center gap-2 rounded-3xl bg-ink py-1.5 pr-2 pl-5 text-papel shadow-lg">
          <span className="py-1.5">{a.texto}</span>
          {(
            [
              ['Ver', a.ver],
              [a.botao, a.botao && (() => a.faz?.())],
            ] as const
          ).map(
            ([t, f]) =>
              f && (
                <button
                  key={t}
                  type="button"
                  className="min-h-10 rounded-lg px-3 font-bold underline underline-offset-4"
                  onClick={() => {
                    poe(null)
                    f()
                  }}
                >
                  {t}
                </button>
              ),
          )}
        </div>
      )}
    </div>
  )
}

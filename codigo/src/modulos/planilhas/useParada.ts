import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

/* A planilha reabre na altura em que a pessoa parou de rolar, mesmo depois de fechar o app. Fica só neste aparelho,
   e o quadro e a tela cheia dividem a mesma marca. O que se guarda é a linha do alto, e não a distância em pixels:
   se entrarem linhas novas acima dela, a planilha continua no mesmo lugar. */
interface Marca {
  /** Linha do alto; ou o título do grupo */
  i?: string
  g?: string
  /** Posição dela, para quando a linha não existe mais */
  n: number
  /** Quanto da linha já tinha subido */
  d: number
  /** Para o lado, na tela cheia e no quadro, que têm colunas diferentes */
  x?: number
  xq?: number
}
export const chaveParada = (base: string, visao: string) => `rola-${base}-${visao}`
const ler = (k: string): Marca | null => {
  try {
    const m = JSON.parse(localStorage.getItem(k) ?? 'null') as Marca | null
    return m && Number.isFinite(m.n) && Number.isFinite(m.d) ? m : null
  } catch {
    return null
  }
}
export type NoAlto = { g: string } | { i: string }
/** Em que altura está o que a marca diz */
export function alturaDe(m: Pick<Marca, 'i' | 'g' | 'n' | 'd'>, L: NoAlto[], alt: number): number {
  let k = m.i !== undefined ? L.findIndex(x => 'i' in x && x.i === m.i) : m.g !== undefined ? L.findIndex(x => 'g' in x && x.g === m.g) : -1
  if (k < 0) k = Math.min(m.n, Math.max(0, L.length - 1))
  return Math.max(0, k * alt + m.d)
}
export function marcaDe(topo: number, L: NoAlto[], alt: number): Pick<Marca, 'i' | 'g' | 'n' | 'd'> {
  if (topo < 1 || !L.length) return { n: 0, d: 0 }
  const n = Math.min(L.length - 1, Math.floor(topo / alt))
  return { ...L[n]!, n, d: Math.round(topo - n * alt) }
}

export function useParada({ caixa, chave, L, pronta, procura, quadro, hoje, ir, mede }: {
  caixa: RefObject<HTMLElement | null>
  chave: string
  L: () => NoAlto[]
  /** Todas as linhas já chegaram */
  pronta: boolean
  /** Durante uma procura a lista é outra: nada se guarda */
  procura?: boolean
  quadro: boolean
  /** Altura do dia de hoje, para a planilha que ninguém rolou */
  hoje: () => number
  /** Muda a cada toque em "Ir para hoje" */
  ir?: number
  /** O que muda o tamanho da tabela */
  mede: string
}, alt: number) {
  const alvo = useRef<[number, number] | null>(null)
  const posto = useRef<[number, number]>([0, 0])
  const foi = useRef(false)
  const falta = useRef<[number, number] | null>(null)
  const relogio = useRef(0)
  const agora = useRef({ L, procura, hoje })
  agora.current = { L, procura, hoje }
  const poe = () => {
    const e = caixa.current
    if (!e || !alvo.current) return
    ;[e.scrollTop, e.scrollLeft] = alvo.current
    posto.current = [e.scrollTop, e.scrollLeft]
  }
  const guarda = useCallback(() => {
    clearTimeout(relogio.current)
    const f = falta.current
    falta.current = null
    if (!f || agora.current.procura) return
    const antes = ler(chave)
    const m: Marca = { ...marcaDe(f[0], agora.current.L(), alt), x: antes?.x, xq: antes?.xq, [quadro ? 'xq' : 'x']: Math.round(f[1]) }
    try {
      localStorage.setItem(chave, JSON.stringify(m))
    } catch {}
  }, [chave, quadro])
  useLayoutEffect(() => {
    if (foi.current || !pronta || !caixa.current) return
    foi.current = true
    const m = ler(chave)
    alvo.current = m ? [alturaDe(m, agora.current.L(), alt), (quadro ? m.xq : m.x) ?? 0] : [agora.current.hoje(), 0]
    poe()
  }, [pronta])
  // A tabela muda de tamanho enquanto se ajeita na tela: enquanto a pessoa não rolar, ela volta para o lugar
  useLayoutEffect(poe, [mede])
  // Fechou a procura: volta para onde estava antes dela
  const procurava = useRef(false)
  useLayoutEffect(() => {
    if (procurava.current && !procura && foi.current) {
      const m = ler(chave)
      if (m) (alvo.current = [alturaDe(m, agora.current.L(), alt), (quadro ? m.xq : m.x) ?? 0]), poe()
    }
    procurava.current = !!procura
  }, [procura])
  useLayoutEffect(() => {
    if (!ir) return
    falta.current = null
    localStorage.removeItem(chave)
    alvo.current = [agora.current.hoje(), 0]
    poe()
  }, [ir])
  useEffect(() => {
    const some = () => document.hidden && guarda()
    document.addEventListener('visibilitychange', some)
    addEventListener('pagehide', guarda)
    return () => {
      document.removeEventListener('visibilitychange', some)
      removeEventListener('pagehide', guarda)
      guarda()
    }
  }, [guarda])
  return (e: HTMLElement) => {
    const [t, x] = posto.current
    if (!foi.current || (alvo.current && Math.abs(e.scrollTop - t) < 2 && Math.abs(e.scrollLeft - x) < 2)) return
    alvo.current = null
    falta.current = [e.scrollTop, e.scrollLeft]
    clearTimeout(relogio.current)
    relogio.current = window.setTimeout(guarda, 250)
  }
}

import { useLayoutEffect } from 'react'

/* As telas com planilhas reabrem onde a pessoa parou, como as abas de um aplicativo. O que se guarda é o quadro que estava no alto
   e a que altura dele, porque o que vem antes muda de tamanho. Fica só neste aparelho. */
interface Onde {
  q?: string
  d: number
  y: number
}
const chave = (tela: string) => 'altura-' + tela
const ler = (tela: string): Onde | null => {
  try {
    const o = JSON.parse(localStorage.getItem(chave(tela)) ?? 'null') as Onde | null
    return o && Number.isFinite(o.y) && Number.isFinite(o.d) ? o : null
  } catch {
    return null
  }
}
const quadros = () => [...document.querySelectorAll<HTMLElement>('main [data-quadro]')]
const agora = (): Onde => {
  const e = scrollY > 0 ? quadros().find(e => e.getBoundingClientRect().bottom > 80) : undefined
  return { q: e?.dataset.quadro, d: Math.round(e?.getBoundingClientRect().top ?? 0), y: Math.round(scrollY) }
}
/** `tela` vazia: esta tela sempre abre no alto */
export function useAltura(tela: string) {
  useLayoutEffect(() => {
    if (!tela) return
    const s = ler(tela)
    let onde: Onde | null = null
    let relogio = 0
    let quadro = 0
    // Os quadros vão chegando e mudando de altura: até a pessoa tocar na tela, ou por um instante, a página se mantém no lugar
    let volta = !!s && s.y > 0
    const ate = performance.now() + 1800
    if (!volta) scrollTo(0, 0)
    const passo = () => {
      if (!volta) return
      const Q = quadros()
      const e = Q.find(e => e.dataset.quadro === s!.q)
      const y = e ? scrollY + e.getBoundingClientRect().top - s!.d : s!.y
      if ((Q.length || !s!.q) && Math.abs(y - scrollY) > 1) scrollTo(0, y)
      if (performance.now() < ate) quadro = requestAnimationFrame(passo)
      else volta = false
    }
    passo()
    const guarda = () => {
      clearTimeout(relogio)
      if (onde) localStorage.setItem(chave(tela), JSON.stringify(onde))
      onde = null
    }
    const rolou = () => {
      if (volta) return
      onde = agora()
      clearTimeout(relogio)
      relogio = window.setTimeout(guarda, 250)
    }
    const para = () => void (volta = false)
    const some = () => document.hidden && guarda()
    const mexe = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const
    mexe.forEach(t => addEventListener(t, para, { passive: true, capture: true }))
    addEventListener('scroll', rolou, { passive: true })
    addEventListener('pagehide', guarda)
    document.addEventListener('visibilitychange', some)
    return () => {
      volta = false
      cancelAnimationFrame(quadro)
      mexe.forEach(t => removeEventListener(t, para, { capture: true }))
      removeEventListener('scroll', rolou)
      removeEventListener('pagehide', guarda)
      document.removeEventListener('visibilitychange', some)
      guarda()
    }
  }, [tela])
}
/** Tocar na aba em que já se está leva ao alto dela */
export const aoAlto = (h: string) => () => {
  if (location.hash === '#/' + h) scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

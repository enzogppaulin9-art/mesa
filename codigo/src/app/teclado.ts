import { useSyncExternalStore } from 'react'

/* Em tela cheia, o Android não encolhe a janela quando o teclado abre, e ele cobre o que está embaixo.
   Aqui a altura do teclado vira a medida --teclado, e a tela, os diálogos e o Caderno sobem junto. */
interface TecladoVirtual extends EventTarget {
  overlaysContent: boolean
  boundingRect: DOMRect
}
const vk = (navigator as { virtualKeyboard?: TecladoVirtual }).virtualKeyboard
const cheia = matchMedia('(display-mode: fullscreen)')
const toque = matchMedia('(pointer: coarse)')
const CHAVE = 'mesa-teclado'

let altura = 0
let espera = 0
/** Aparelho que não informa a altura: a pessoa liga nos Ajustes e a Mesa reserva o espaço de um teclado comum */
export const lerReserva = () => {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}
const ouvintes = new Set<() => void>()
export function poeReserva(s: boolean) {
  try {
    if (s) localStorage.setItem(CHAVE, '1')
    else localStorage.removeItem(CHAVE)
  } catch {}
  ouvintes.forEach(f => f())
}
export const useReserva = () =>
  useSyncExternalStore(
    f => {
      ouvintes.add(f)
      return () => void ouvintes.delete(f)
    },
    lerReserva,
  )

const escreve = (e: Element | null): e is HTMLElement => !!e && (e instanceof HTMLTextAreaElement || (e instanceof HTMLInputElement && !/^(checkbox|radio|button|file|range|color|date|time|submit)$/.test(e.type)) || (e as HTMLElement).isContentEditable)
/** O campo em uso, mesmo quando está dentro do Caderno */
function campo(): HTMLElement | null {
  const a = document.activeElement
  if (a instanceof HTMLIFrameElement) {
    try {
      const b = a.contentDocument?.activeElement ?? null
      return b && /^(input|textarea)$/i.test(b.tagName) ? (b as HTMLElement) : b && (b as HTMLElement).isContentEditable ? (b as HTMLElement) : null
    } catch {
      return null
    }
  }
  return escreve(a) ? a : null
}
function medir() {
  const vv = visualViewport
  const cobre = vv && vv.scale < 1.05 ? innerHeight - vv.height - vv.offsetTop : 0
  let h = Math.max(vk?.overlaysContent ? vk.boundingRect.height : 0, cobre)
  if (h < 80) h = 0
  if (!h && cheia.matches && toque.matches && lerReserva() && campo()) h = Math.round(innerHeight * (innerHeight > innerWidth ? 0.42 : 0.52))
  h = Math.round(Math.min(h, innerHeight * 0.75))
  if (h === altura) return
  altura = h
  document.documentElement.style.setProperty('--teclado', h + 'px')
  document.documentElement.toggleAttribute('data-teclado', h > 0)
  if (h) requestAnimationFrame(mostrarCampo)
}
/** Rola até o campo ficar acima do teclado */
function mostrarCampo() {
  const a = campo()
  if (!a || a.ownerDocument !== document) return
  let r = a.getBoundingClientRect()
  if (a.isContentEditable) {
    const s = getSelection()
    if (!s?.rangeCount || !s.focusNode) return
    // Linha vazia não tem medida: vale a do bloco onde está o cursor
    const no = s.focusNode instanceof Element ? (s.focusNode.childNodes[s.focusOffset] ?? s.focusNode) : s.focusNode
    const g = s.getRangeAt(0).getBoundingClientRect()
    r = g.height ? g : (no instanceof Element ? no : no.parentElement!).getBoundingClientRect()
    if (r.height > innerHeight / 2) return
  }
  // No editor de páginas, os comandos ficam em uma barra em cima do teclado
  const fim = innerHeight - altura - (a.isContentEditable ? 64 : 8)
  if (r.bottom > fim || r.top < 0) {
    if (a.isContentEditable) scrollBy({ top: r.top - fim / 2 })
    else a.scrollIntoView({ block: 'center' })
  }
}

export function ligarTeclado() {
  const modo = () => {
    if (vk) vk.overlaysContent = cheia.matches && toque.matches
    medir()
  }
  modo()
  cheia.addEventListener('change', modo)
  vk?.addEventListener('geometrychange', medir)
  visualViewport?.addEventListener('resize', medir)
  const depois = () => {
    clearTimeout(espera)
    espera = window.setTimeout(medir, 250)
  }
  addEventListener('focusin', depois)
  addEventListener('focusout', depois)
  // Escrever até o fim da tela: a linha nova também precisa ficar à vista
  let quadro = 0
  document.addEventListener('selectionchange', () => {
    if (!altura) return
    cancelAnimationFrame(quadro)
    quadro = requestAnimationFrame(mostrarCampo)
  })
  // O foco que entra no Caderno não avisa a janela de fora
  addEventListener('blur', depois)
}
/** Quanto da janela o teclado cobre agora */
export const alturaTeclado = () => altura
export const emTelaCheia = () => cheia.matches && toque.matches

import { useSyncExternalStore } from 'react'
import { hojeISO } from '../dados/datas'

/* O que depende do aparelho: virar o dia, instalar e trocar de versão */
type Estado = { hoje: string; agora: number; instala: BeforeInstallPromptEvent | null; instalado: boolean; nova: boolean }
let e: Estado = {
  hoje: hojeISO(),
  agora: Date.now(),
  instala: null,
  instalado: matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches,
  nova: false,
}
const ouvintes = new Set<() => void>()
const poe = (m: Partial<Estado>) => {
  e = { ...e, ...m }
  ouvintes.forEach(f => f())
}
export const useAparelho = () =>
  useSyncExternalStore(
    f => {
      ouvintes.add(f)
      return () => ouvintes.delete(f)
    },
    () => e,
  )
export const useHoje = () => useAparelho().hoje

const tique = () => {
  if (Date.now() - e.agora >= 30000 || hojeISO() !== e.hoje) poe({ hoje: hojeISO(), agora: Date.now() })
}
setInterval(tique, 30000)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return
  tique()
  // Voltou ao app com uma versão nova já baixada: entra agora, se não houver nada pela metade
  if (e.nova && livre()) return entrarNova()
  procurar().catch(() => {})
})

/** Nada aberto que uma troca de versão pudesse interromper */
let arquivo = 0
// Escolher um arquivo esconde o app no Android: a volta não pode recarregar a página e perder a escolha
addEventListener('click', ev => ev.target instanceof HTMLInputElement && ev.target.type === 'file' && (arquivo = Date.now()), true)
const livre = () => !/^#\/(faculdade|receber|importar|ligar)/.test(location.hash) && Date.now() - arquivo > 3e5 && !document.querySelector('dialog[open], [data-ocupado]') && !document.activeElement?.closest('input, textarea, select, [contenteditable]')

addEventListener('beforeinstallprompt', ev => {
  ev.preventDefault()
  poe({ instala: ev })
})
addEventListener('appinstalled', () => poe({ instala: null, instalado: true }))
export async function instalar() {
  const i = e.instala
  if (!i) return
  await i.prompt()
  if ((await i.userChoice).outcome === 'accepted') poe({ instala: null })
}

// ---- versões ----
let reg: ServiceWorkerRegistration | null = null
let vista = 0
export async function registrar() {
  const w = navigator.serviceWorker
  if (!w || import.meta.env.DEV) return
  const tinha = !!w.controller
  let trocou = false
  w.addEventListener('controllerchange', () => {
    // Na primeira visita o serviço só assume; depois disso, é uma versão nova que a pessoa pediu
    if (!tinha || trocou) return
    trocou = true
    location.reload()
  })
  reg = await w.register('./sw.js')
  vista = Date.now()
  const olha = () => reg?.waiting && w.controller && poe({ nova: true })
  olha()
  // O app acabou de abrir e a versão nova já estava esperando: o Android quase nunca fecha o app de vez
  if (e.nova && livre()) return entrarNova()
  reg.addEventListener('updatefound', () => reg?.installing?.addEventListener('statechange', olha))
}
/** Procura versão nova, no máximo a cada 5 minutos quando ninguém pediu */
export async function procurar(pediu = false): Promise<'nova' | 'mesma' | 'sem-rede'> {
  if (!reg || (!pediu && Date.now() - vista < 3e5)) return 'mesma'
  if (!navigator.onLine) return 'sem-rede'
  vista = Date.now()
  try {
    await reg.update()
  } catch {
    return 'sem-rede'
  }
  const n = reg.installing
  if (n) await new Promise<void>(r => n.addEventListener('statechange', () => n.state !== 'installing' && r()))
  return reg.waiting ? 'nova' : 'mesma'
}
export const entrarNova = () => reg?.waiting?.postMessage('ja')

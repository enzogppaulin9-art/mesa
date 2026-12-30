import { useEffect } from 'react'

/* Avisos de cronômetro com o app aberto: apito, vibração e tela acesa */
let a: AudioContext | null = null
/** O navegador só deixa tocar depois de um toque: chamar ao começar um cronômetro */
export function prepararSom() {
  try {
    a ??= new AudioContext()
    if (a.state === 'suspended') a.resume().catch(() => {})
  } catch {}
}
export function apitar(vezes = 2) {
  try {
    navigator.vibrate?.(Array.from({ length: vezes }, () => [180, 120]).flat())
    if (!a || a.state !== 'running') return
    for (let i = 0; i < vezes; i++) {
      const o = a.createOscillator()
      const g = a.createGain()
      const t = a.currentTime + i * 0.3
      o.frequency.value = 880
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
      o.connect(g).connect(a.destination)
      o.start(t)
      o.stop(t + 0.25)
    }
  } catch {}
}
/** Não deixa a tela apagar enquanto `sim`. Volta a pedir quando a pessoa volta ao app */
export function useTelaAcesa(sim: boolean) {
  useEffect(() => {
    if (!sim || !navigator.wakeLock) return
    let l: WakeLockSentinel | null = null
    let vale = true
    const pede = () => {
      if (document.hidden) return
      navigator.wakeLock.request('screen').then(
        x => {
          if (vale) l = x
          else x.release()
        },
        () => {},
      )
    }
    pede()
    document.addEventListener('visibilitychange', pede)
    return () => {
      vale = false
      document.removeEventListener('visibilitychange', pede)
      l?.release().catch(() => {})
    }
  }, [sim])
}

import { useSyncExternalStore } from 'react'

/* Endereços: #/hoje, #/tarefas, #/entrada, #/faculdade, #/faculdade/<endereço do Caderno>, #/ajustes, #/lixeira */
export const TELAS = ['hoje', 'tarefas', 'entrada', 'faculdade', 'ajustes', 'lixeira'] as const
export type Tela = (typeof TELAS)[number]

const ouve = (f: () => void) => {
  addEventListener('hashchange', f)
  return () => removeEventListener('hashchange', f)
}
export const useRota = (): { tela: Tela; arg: string } => {
  const h = useSyncExternalStore(ouve, () => location.hash)
  const [, tela = '', arg = ''] = /^#\/([\w-]*)\/?(.*)$/.exec(h) ?? []
  return { tela: (TELAS as readonly string[]).includes(tela) ? (tela as Tela) : 'hoje', arg }
}
export const ir = (h: string) => {
  location.hash = '#/' + h
}
/** Troca o endereço sem criar um passo a mais no botão de voltar */
export const trocar = (h: string) => location.replace('#/' + h)

import { useSyncExternalStore } from 'react'

/* Endereços: #/hoje, #/painel, #/tarefas (a lista do Hoje em uma tela só dela), #/entrada, #/faculdade, #/faculdade/<endereço do Caderno>, #/ajustes, #/lixeira,
   #/paginas, #/paginas/tag-<etiqueta>, #/p/<página>, #/importar, #/importar/para-<planilha>, #/importar/em-<página>,
   #/mais, #/treino, #/treino/fazer-<treino>, #/treino/evolucao, #/musicas, #/dinheiro, #/foco, #/atendimentos,
   #/habitos, #/habitos/<hábito>, #/metas, #/metas/<meta>, #/metas/nova, #/semana, #/semana/rever-<segunda>/<passo>,
   #/psicologa, #/psicologa/recordacoes, #/psicologa/sessoes, #/psicologa/r-<reflexão>, #/psicologa/t-<tópico>,
   #/conflitos, #/pedidos, #/ligar/<código> (ligar um aparelho; ver sync/estado.ts),
   #/receber/<texto> (dados que chegam por um link; ver dados/recado.ts) */
export const TELAS = ['hoje', 'painel', 'faculdade', 'paginas', 'mais', 'tarefas', 'entrada', 'treino', 'musicas', 'dinheiro', 'foco', 'habitos', 'metas', 'semana', 'atendimentos', 'psicologa', 'ajustes', 'lixeira', 'p', 'importar', 'receber', 'conflitos', 'pedidos', 'ligar'] as const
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
/** Para ir depois de esperar algo: se a pessoa já mudou de tela enquanto isso, fica onde ela está */
export const daqui = () => {
  const de = location.hash
  return (h: string) => void (location.hash === de && ir(h))
}
/** Troca o endereço sem criar um passo a mais no botão de voltar */
export const trocar = (h: string) => location.replace('#/' + h)

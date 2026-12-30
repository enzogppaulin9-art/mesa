/* Captura, busca e "nova página" abrem de qualquer tela. App.tsx registra quem desenha */
export type Janela = { t: 'captura'; texto?: string } | { t: 'busca' } | { t: 'nova'; pai?: string } | null
let abre: ((j: Janela) => void) | null = null
let espera: Janela = null
export function ligaJanelas(f: ((j: Janela) => void) | null) {
  abre = f
  if (f && espera) f(espera), (espera = null)
}
const pede = (j: Janela) => (abre ? abre(j) : void (espera = j))
export const abrirCaptura = (texto?: string) => pede({ t: 'captura', texto })
export const abrirBusca = () => pede({ t: 'busca' })
export const abrirNova = (pai?: string) => pede({ t: 'nova', pai })

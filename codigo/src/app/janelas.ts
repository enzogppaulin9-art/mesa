/* Captura e busca abrem de qualquer tela */
export type Janela = { t: 'captura'; texto?: string } | { t: 'busca' } | null
let abre: ((j: Janela) => void) | null = null
let espera: Janela = null
export function ligaJanelas(f: ((j: Janela) => void) | null) {
  abre = f
  if (f && espera) f(espera)
  espera = null
}
const pede = (j: Janela) => (abre ? abre(j) : (espera = j))
export const abrirCaptura = (texto?: string) => pede({ t: 'captura', texto })
export const abrirBusca = () => pede({ t: 'busca' })

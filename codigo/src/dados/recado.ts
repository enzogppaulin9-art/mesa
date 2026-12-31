import { inflateSync, strFromU8 } from 'fflate'
import { ErroPlanilha } from '../planilha/xlsx'
import { conferir, ErroCopia, lerCopia, type Lida } from './copia'

/* Dados que chegam como texto, por um link (#/receber/<texto>) ou colados: "MESA1." e o JSON do backup comprimido.
   Serve para levar algo pronto até o aparelho sem baixar arquivo. */
export const MARCA = 'MESA1.'

export function lerRecado(s: string): Lida {
  const t = s.replace(/\s+/g, '').replace(/^.*#\/receber\//, '')
  if (!t.startsWith(MARCA)) throw new ErroCopia('O texto copiado não é da Mesa. Copie de novo e volte aqui.')
  let json: string
  try {
    const b = atob(t.slice(MARCA.length).replace(/-/g, '+').replace(/_/g, '/'))
    json = strFromU8(inflateSync(Uint8Array.from(b, c => c.charCodeAt(0))))
  } catch {
    throw new ErroCopia('O texto chegou incompleto. Copie de novo e volte aqui.')
  }
  return { ...conferir(json), temCaderno: false, arquivos: new Map() }
}

/** Uma planilha do Google Drive, escolhida no caderno online: "XLS1." e o JSON comprimido com as partes do .xlsx, ou o texto do .csv */
export const MARCA_PLANILHA = 'XLS1.'
export interface DoDrive {
  /** Nome */
  n: string
  /** Módulo para onde vai; vazio quando é para Páginas */
  d?: string
  /** Partes do .xlsx, pelo caminho dentro dele */
  f?: Record<string, string>
  csv?: string
}
export const ehPlanilha = (s: string) => /^\s*(\S*#\/importar\/)?XLS1\./.test(s)
export function lerPlanilhaMandada(s: string): DoDrive {
  const t = s.replace(/\s+/g, '').replace(/^.*#\/importar\//, '')
  let x: DoDrive
  try {
    const b = atob(t.slice(MARCA_PLANILHA.length).replace(/-/g, '+').replace(/_/g, '/'))
    x = JSON.parse(strFromU8(inflateSync(Uint8Array.from(b, c => c.charCodeAt(0))))) as DoDrive
  } catch {
    throw new ErroPlanilha('A planilha chegou incompleta. Volte ao Caderno e mande de novo.')
  }
  if (typeof x?.n !== 'string' || (typeof x.csv !== 'string' && (typeof x.f !== 'object' || !x.f))) throw new ErroPlanilha('Não reconheci o que chegou. Volte ao Caderno e mande de novo.')
  return x
}

/** Um backup da Mesa, seja qual for o nome do arquivo; null quando é outra coisa (uma planilha, um texto) */
export function pareceCopia(b: Uint8Array): Lida | null {
  try {
    return lerCopia(b)
  } catch {
    return null
  }
}

/** O que acabou de chegar e ainda não foi guardado. A tela Receber mostra e pergunta */
let chegou: Lida | null = null
export const deixar = (l: Lida) => void (chegou = l)
export const pegar = () => {
  const l = chegou
  chegou = null
  return l
}

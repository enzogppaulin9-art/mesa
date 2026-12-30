import { useSyncExternalStore } from 'react'
import type { Modulo } from '../dados/esquema'
import { leConf, poeConf } from '../dados/banco'

/* PIN que esconde Dinheiro e Atendimentos neste aparelho. É uma porta, não um cofre: os dados continuam
   no aparelho e no arquivo de backup sem cifra. O PIN não vai no backup nem para outros aparelhos. */
export const PROTEGIDOS: Modulo[] = ['dinheiro', 'atendimentos']
const FECHA_DEPOIS = 5 * 6e4
interface Guardado {
  sal: string
  pin: string
  /** Código de recuperação, também só o resumo dele */
  rec: string
  erros?: number
  ate?: number
}
let g: Guardado | null | undefined
let estado = { pronta: false, ligada: false, aberta: false }
const ouvintes = new Set<() => void>()
const poe = (m: Partial<typeof estado>) => {
  estado = { ...estado, ...m }
  ouvintes.forEach(f => f())
}
export const useTranca = () =>
  useSyncExternalStore(
    f => {
      ouvintes.add(f)
      return () => void ouvintes.delete(f)
    },
    () => estado,
  )
/** Enquanto não se sabe se há PIN, conta como fechado: nada aparece por um instante */
const fechada = () => !estado.pronta || (estado.ligada && !estado.aberta)
export const fechado = (m: Modulo | undefined) => !!m && PROTEGIDOS.includes(m) && fechada()
export const useFechado = (m: Modulo | undefined) => (useTranca(), fechado(m))

const texto = (b: Uint8Array) => btoa(String.fromCharCode(...b))
async function resumo(s: string, sal: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(s), 'PBKDF2', false, ['deriveBits'])
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: 210000 }, k, 256)
  return texto(new Uint8Array(b))
}
export async function comecarTranca() {
  g = (await leConf<Guardado | null>('tranca')) ?? null
  poe({ pronta: true, ligada: !!g })
}
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const limpaCodigo = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')
/** Liga ou troca o PIN. Devolve o código de recuperação, que só aparece esta vez */
export async function ligar(pin: string): Promise<string> {
  const cod = [...crypto.getRandomValues(new Uint8Array(12))].map(n => LETRAS[n % LETRAS.length]).join('')
  const sal = texto(crypto.getRandomValues(new Uint8Array(16)))
  const novo = { sal, pin: await resumo(pin, sal), rec: await resumo(cod, sal) }
  await poeConf('tranca', novo)
  g = novo
  poe({ ligada: true, aberta: true })
  return cod.match(/.{4}/g)!.join('-')
}
export async function desligar() {
  await poeConf('tranca', null)
  g = null
  poe({ ligada: false, aberta: false })
}
/** 'sim', 'nao' ou quantos segundos esperar depois de muitos erros */
export async function tentar(s: string, codigo = false): Promise<'sim' | 'nao' | number> {
  if (!g) return 'sim'
  const falta = Math.ceil(((g.ate ?? 0) - Date.now()) / 1000)
  if (falta > 0) return falta
  const certo = (await resumo(codigo ? limpaCodigo(s) : s, g.sal)) === (codigo ? g.rec : g.pin)
  const erros = certo ? 0 : (g.erros ?? 0) + 1
  g = { ...g, erros, ate: erros >= 5 ? Date.now() + Math.min(3e5, 3e4 * 2 ** (erros - 5)) : undefined }
  await poeConf('tranca', g)
  if (!certo) return erros >= 5 ? Math.ceil((g.ate! - Date.now()) / 1000) : 'nao'
  if (codigo) await desligar()
  else poe({ aberta: true })
  return 'sim'
}
export const fechar = () => poe({ aberta: false })
let saiu = 0
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saiu = Date.now()
    else if (estado.aberta && Date.now() - saiu > FECHA_DEPOIS) fechar()
  })

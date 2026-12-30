import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate'
import { b64, deB64 } from '../dados/cofre'

/* A cifra do que vai para o servidor. Mesmo formato do Caderno (js/ponte.js, fecha e abre), para o caderno online
   conseguir ler os pedidos ao Claude: base64 de [1 = comprimido][12 bytes sorteados][AES-GCM], com o nome do item na conta. */
export interface Chaves {
  seg: string
  entra: string
  aes: CryptoKey
  mac: CryptoKey
}
const resumo = (s: string) => crypto.subtle.digest('SHA-256', strToU8(s) as BufferSource)
const hex = (b: ArrayBuffer, n = 64) => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('').slice(0, n)
export const sha = async (s: string) => hex(await resumo(s))

export async function chavesDe(seg: string): Promise<Chaves> {
  return {
    seg,
    entra: await sha('entrar:' + seg),
    aes: await crypto.subtle.importKey('raw', await resumo('cifra:' + seg), 'AES-GCM', false, ['encrypt', 'decrypt']),
    mac: await crypto.subtle.importKey('raw', await resumo('nomes:' + seg), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
  }
}
/** Nome do item no servidor: não diz de que tabela é, nem dá para adivinhar */
export const nomeDe = async (k: Chaves, tabela: string, id: string) => (tabela === 'pedidos' ? 'p/' : 'r/') + (await embaralha(k, tabela + '/' + id))
export const nomeArquivo = (k: Chaves, id: string) => embaralha(k, 'arquivo/' + id)
const embaralha = async (k: Chaves, s: string) => hex(await crypto.subtle.sign('HMAC', k.mac, strToU8(s) as BufferSource), 32)

export async function fechar(k: Chaves, nome: string, u: Uint8Array, aperta = false): Promise<string> {
  const z = aperta && u.length > 300
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: strToU8(nome) as BufferSource }, k.aes, (z ? gzipSync(u) : u) as BufferSource))
  const r = new Uint8Array(13 + c.length)
  r[0] = z ? 1 : 0
  r.set(iv, 1)
  r.set(c, 13)
  return b64(r)
}
export async function abrir(k: Chaves, nome: string, t: string): Promise<Uint8Array> {
  const u = deB64(t)
  const p = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(1, 13), additionalData: strToU8(nome) as BufferSource }, k.aes, u.subarray(13)))
  return u[0] ? gunzipSync(p) : p
}
export const fecharObj = (k: Chaves, nome: string, o: unknown) => fechar(k, nome, strToU8(JSON.stringify(o)), true)
export const abrirObj = async (k: Chaves, nome: string, t: string): Promise<unknown> => JSON.parse(strFromU8(await abrir(k, nome, t)))

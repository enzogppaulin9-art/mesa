import { useSyncExternalStore } from 'react'
import { bd, leConf, poeConf } from '../dados/banco'
import { abertas, b64, crua, deB64, fechaCelula, abreCelula, cifrada, fora, nomesFechados, poeChaves, poeProtegidas, PROTEGIDAS, temFechada } from '../dados/cofre'
import { fechaFotos } from '../dados/copia'
import type { Linha, Modulo, Pagina, Valor } from '../dados/esquema'
import { aoGravar, gravar, sinc } from '../dados/gravar'
import { novoId, relogioDe } from '../dados/relogio'
import { trocouCofre } from '../dados/vivo'

/* PIN de Dinheiro, Atendimentos e Psicóloga. Ele abre uma chave sorteada, e é ela que cifra as células (dados/cofre.ts).
   A chave, embrulhada pelo PIN e pelo código de recuperação, fica no registro "cofre" dos ajustes: vai no backup
   e nos outros aparelhos, e o mesmo PIN vale em todos. Sem o PIN e sem o código, ninguém abre.
   PIN de antes da fase 5 (conf/tranca) só esconde as telas, até a pessoa mandar cifrar. */
export const PROTEGIDOS: Modulo[] = ['dinheiro', 'atendimentos', 'psicologa']
const FECHA_DEPOIS = 5 * 6e4
const VOLTAS = 600000
interface Embrulho {
  s: string
  n: number
  c: string
}
/** Uma chave: aberta pelo PIN e pelo código; por outra chave (`por`), quando o PIN mudou de dono; ou livre, sem PIN nenhum */
type Chave = { pin: Embrulho; rec: Embrulho } | { por: string; c: string } | { livre: string }
export interface Cofre {
  atual: string
  K: Record<string, Chave>
}
interface Antigo {
  sal: string
  pin: string
  rec: string
}
let cofre: Cofre | null = null
let antigo: Antigo | null = null
/** O PIN de antes, enquanto a pessoa decide se quer cifrar */
let pinDaVez = ''
let estado = {
  pronta: false,
  ligada: false,
  aberta: false,
  /** PIN de antes, que só esconde */
  antiga: false,
  /** Há dados fechados com o PIN de outro aparelho */
  outra: false,
}
const ouvintes = new Set<() => void>()
const poe = (m: Partial<typeof estado>) => {
  estado = { ...estado, ...m }
  ouvintes.forEach(f => f())
}
export const estadoTranca = () => estado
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

// ---- embrulhos ----
async function derivar(s: string, sal: Uint8Array, n: number, bits = false) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(s), 'PBKDF2', false, ['deriveBits', 'deriveKey'])
  const como = { name: 'PBKDF2', hash: 'SHA-256', salt: sal as BufferSource, iterations: n }
  return bits ? crypto.subtle.deriveBits(como, k, 256) : crypto.subtle.deriveKey(como, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}
const cifrar = async (k: CryptoKey, b: Uint8Array) => {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, b as BufferSource))
  const u = new Uint8Array(12 + c.length)
  u.set(iv)
  u.set(c, 12)
  return b64(u)
}
const decifrar = async (k: CryptoKey, s: string) => {
  const u = deB64(s)
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, k, u.subarray(12)))
}
const crude = (b: Uint8Array) => crypto.subtle.importKey('raw', b as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt'])
async function embrulhar(segredo: string, chave: Uint8Array): Promise<Embrulho> {
  const s = crypto.getRandomValues(new Uint8Array(16))
  return { s: b64(s), n: VOLTAS, c: await cifrar((await derivar(segredo, s, VOLTAS)) as CryptoKey, chave) }
}
const abrir = async (segredo: string, e: Embrulho): Promise<Uint8Array | null> => {
  try {
    return await decifrar((await derivar(segredo, deB64(e.s), e.n)) as CryptoKey, e.c)
  } catch {
    return null
  }
}
/** Todas as chaves que este segredo abre, direto ou por meio de outra */
export async function abrirCofre(c: Cofre, segredo: string, codigo = false, ja = new Map<string, Uint8Array>()): Promise<Map<string, Uint8Array>> {
  const R = new Map(ja)
  if (segredo) await Promise.all(Object.entries(c.K).map(async ([k, x]) => {
    if (R.has(k) || !('pin' in x)) return
    const b = await abrir(codigo ? limpaCodigo(segredo) : segredo, codigo ? x.rec : x.pin)
    if (b) R.set(k, b)
  }))
  for (let mais = true; mais; ) {
    mais = false
    for (const [k, x] of Object.entries(c.K)) {
      if (R.has(k)) continue
      if ('livre' in x) R.set(k, deB64(x.livre)), (mais = true)
      else if ('por' in x && R.has(x.por)) {
        const b = await decifrar(await crude(R.get(x.por)!), x.c).catch(() => null)
        if (b) R.set(k, b), (mais = true)
      }
    }
  }
  return R
}

// ---- estado ----
const lerCofre = async () => ((await bd.ajustes.get('cofre'))?.v as Cofre | undefined) ?? null
const guardar = (c: Cofre) => gravar([{ tabela: 'ajustes', id: 'cofre', campos: { v: c, lixo: undefined } }])
const linhasProtegidas = async (mais: string[] = []) => (await Promise.all([...PROTEGIDAS, ...mais].map(b => bd.linhas.where('[base+ordem]').between([b, -Infinity], [b, Infinity]).toArray()))).flat()
const usadas = () =>
  bd.transaction('r', bd.linhas, async t => {
    crua(t)
    return nomesFechados(await linhasProtegidas())
  })
/** Há algo fechado com uma chave que ainda não abrimos? */
const faltaChave = async (K: Map<string, Uint8Array>) => [...(await usadas())].some(k => !K.has(k))
async function acertar(K: Map<string, Uint8Array>) {
  poeChaves(K, cofre?.atual ?? '')
  trocouCofre()
}
/** A pessoa pode pôr as planilhas dela dentro do Dinheiro: com PIN, elas são cifradas também */
const acharProtegidas = async () => poeProtegidas((await bd.paginas.filter(p => p.tipo === 'planilha' && !!p.modulo && PROTEGIDOS.includes(p.modulo)).primaryKeys()) as string[])
/** Planilhas que saíram do Dinheiro enquanto o PIN estava fechado aqui: ainda têm células cifradas */
const esquecidas = () =>
  bd.transaction('r', bd.linhas, async t => {
    crua(t)
    const S = new Set<string>()
    await bd.linhas.each(l => void (!PROTEGIDAS.has(l.base) && temFechada(l) && S.add(l.base)))
    return [...S]
  })
export async function comecarTranca() {
  cofre = await lerCofre()
  if (cofre) await acharProtegidas()
  antigo = cofre?.atual ? null : ((await leConf<Antigo | null>('tranca')) ?? null)
  if (cofre) await acertar(await abrirCofre(cofre, ''))
  poe({ pronta: true, ligada: !!cofre?.atual || !!antigo, antiga: !!antigo, aberta: false })
  if (cofre) await arruma(await esquecidas())
}
// O cofre pode chegar ou mudar pela sincronização
let mexendo = false
aoGravar(async A => {
  if (mexendo || !estado.pronta || !A.some(a => a.tabela === 'ajustes' && a.id === 'cofre')) return
  const antes = cofre?.atual
  cofre = await lerCofre()
  if (cofre) await acharProtegidas()
  const K = cofre ? await abrirCofre(cofre, '', false, new Map(abertas())) : new Map<string, Uint8Array>()
  if (cofre?.atual) {
    antigo = null
    await poeConf('tranca', null)
  }
  await acertar(K)
  const aberta = !!cofre?.atual && K.has(cofre.atual) && estado.aberta
  if (!aberta && cofre?.atual) await acertar(await abrirCofre(cofre, ''))
  poe({ ligada: !!cofre?.atual || !!antigo, antiga: !!antigo, aberta: aberta || (!cofre?.atual && !!antigo && estado.aberta), outra: false })
  if (antes !== cofre?.atual || aberta) await arruma()
  if (aberta) poe({ outra: await faltaChave(K) })
})

// Uma planilha entrou no Dinheiro ou saiu dele
aoGravar(async A => {
  if (!estado.pronta || !cofre) return
  const mudou = A.some(a => {
    const p = a.novo as Pagina | null | undefined
    return a.tabela === 'paginas' && p?.tipo === 'planilha' && PROTEGIDAS.has(a.id) !== (!!p.modulo && PROTEGIDOS.includes(p.modulo))
  })
  if (!mudou) return
  const { entrou, saiu } = await acharProtegidas()
  await arruma(saiu)
  trocouCofre(saiu)
  if (entrou.length) await fechaFotos()
})

/** Deixa todas as células como o PIN manda: cifradas com a chave de agora, ou abertas quando não há PIN.
    `mais`: planilhas que deixaram de ser protegidas e podem ter células fechadas */
export async function arruma(mais?: string[]): Promise<number> {
  let n = 0
  await bd.transaction('rw', bd.linhas, bd.fila, async t => {
    crua(t)
    const M: [Linha, string[]][] = []
    for (const l of await linhasProtegidas(mais)) {
      const F = fora(l)
      if (F.length) M.push([l, F])
    }
    if (!(n = M.length)) return
    const qual = cofre?.atual ?? ''
    await bd.linhas.bulkPut(M.map(([l, F]) => ({ ...l, v: { ...l.v, ...Object.fromEntries(F.map(c => [c, qual && PROTEGIDAS.has(l.base) ? fechaCelula(l.id, c, l.v[c]!) : abreCelula(l.id, c, l.v[c]!)])) } })))
    if (!sinc.ligada) return
    // O valor é o mesmo, então o relógio também: só o jeito de guardar muda, e o servidor precisa receber
    const naFila = new Map((await bd.fila.where('[tabela+id]').anyOf(M.map(([l]) => ['linhas', l.id])).toArray()).map(f => [f.id, f]))
    await bd.fila.bulkDelete([...naFila.values()].map(f => f.n))
    await bd.fila.bulkAdd(
      M.map(([l, F]) => {
        const f = naFila.get(l.id)
        const C = F.map(c => 'v.' + c)
        return { tabela: 'linhas' as const, id: l.id, op: 'por' as const, campos: [...new Set([...(f?.campos ?? []), ...C])], em: Date.now(), velho: f?.velho, de: { ...Object.fromEntries(C.map(c => [c, relogioDe(l, c)])), ...f?.de } }
      }),
    )
  })
  await fechaConflitos()
  return n
}
/** O valor que perdeu um conflito de Dinheiro ou Atendimentos também não pode ficar às claras */
async function fechaConflitos() {
  if (!cofre?.atual) return
  const L = (await bd.conflitos.toArray()).filter(c => c.tabela === 'linhas' && c.campo && [c.ficou, c.outro].some(v => v !== undefined && !cifrada(v)))
  if (!L.length) return
  const D = await bd.linhas.bulkGet(L.map(c => c.alvo))
  const M = L.filter((_, i) => D[i] && PROTEGIDAS.has(D[i].base))
  const f = (c: (typeof L)[number], v: unknown) => (v === undefined || cifrada(v) ? v : fechaCelula(c.alvo, c.campo!.slice(2), v as Valor))
  if (M.length) await gravar(M.map(c => ({ tabela: 'conflitos', id: c.id, campos: { ficou: f(c, c.ficou), outro: f(c, c.outro) } })))
}

const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const limpaCodigo = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')
const novoCodigo = () => [...crypto.getRandomValues(new Uint8Array(12))].map(n => LETRAS[n % LETRAS.length]).join('')
/** Cria ou troca o PIN. Devolve o código de recuperação, que só aparece esta vez */
export async function ligar(pin: string): Promise<string> {
  const cod = novoCodigo()
  mexendo = true
  try {
    cofre = await lerCofre()
    const K = new Map(abertas())
    // Trocar o PIN embrulha a mesma chave de novo: nada precisa ser cifrado outra vez
    const qual = cofre?.atual && K.has(cofre.atual) ? cofre.atual : novoId().slice(0, 6)
    if (!K.has(qual)) K.set(qual, crypto.getRandomValues(new Uint8Array(32)))
    const chave = K.get(qual)!
    await acharProtegidas()
    const novo: Cofre = { atual: qual, K: { ...cofre?.K, [qual]: { pin: await embrulhar(pin, chave), rec: await embrulhar(cod, chave) } } }
    await prender(novo, K)
    await guardar(novo)
    await poeConf('tranca', null)
    antigo = null
    cofre = novo
    await acertar(K)
    await arruma()
    await fechaFotos()
  } finally {
    mexendo = false
  }
  pinDaVez = ''
  poe({ ligada: true, aberta: true, antiga: false, outra: false })
  return cod.match(/.{4}/g)!.join('-')
}
/** As chaves que já abrimos passam a abrir pela de agora: um PIN só para tudo */
async function prender(c: Cofre, K: Map<string, Uint8Array>) {
  const mestra = K.get(c.atual)
  if (!mestra) return
  const m = await crude(mestra)
  for (const [k, x] of Object.entries(c.K)) if (k !== c.atual && K.has(k) && 'pin' in x) c.K[k] = { por: c.atual, c: await cifrar(m, K.get(k)!) }
}
export const cifrarAgora = () => ligar(pinDaVez)
export const podeCifrar = () => estado.antiga && !!pinDaVez
export async function desligar() {
  mexendo = true
  try {
    cofre = await lerCofre()
    if (cofre) {
      const K = new Map(abertas())
      const c: Cofre = { atual: '', K: Object.fromEntries(Object.entries(cofre.K).map(([k, x]) => [k, K.has(k) ? { livre: b64(K.get(k)!) } : x])) }
      cofre = c
      await acertar(K)
      await arruma()
      await guardar(c)
    }
    await poeConf('tranca', null)
    antigo = null
  } finally {
    mexendo = false
  }
  poe({ ligada: false, aberta: false, antiga: false, outra: !!cofre && (await faltaChave(abertas())) })
}
/** 'sim', 'nao' ou quantos segundos esperar depois de muitos erros */
export async function tentar(s: string, codigo = false): Promise<'sim' | 'nao' | number> {
  if (!estado.ligada && !estado.outra) return 'sim'
  const e = (await leConf<{ erros: number; ate?: number }>('pin-erros')) ?? { erros: 0 }
  const falta = Math.ceil(((e.ate ?? 0) - Date.now()) / 1000)
  if (falta > 0) return falta
  let certo = false
  let K = new Map(abertas())
  if (cofre?.atual || estado.outra) {
    const antes = K.size
    K = await abrirCofre(cofre!, s, codigo, K)
    certo = K.size > antes
  } else if (antigo) {
    const b = b64(new Uint8Array((await derivar(codigo ? limpaCodigo(s) : s, new TextEncoder().encode(antigo.sal), 210000, true)) as ArrayBuffer))
    certo = b === (codigo ? antigo.rec : antigo.pin)
  }
  const erros = certo ? 0 : e.erros + 1
  const ate = erros >= 5 ? Date.now() + Math.min(3e5, 3e4 * 2 ** (erros - 5)) : undefined
  await poeConf('pin-erros', { erros, ate })
  if (!certo) return ate ? Math.ceil((ate - Date.now()) / 1000) : 'nao'
  if (cofre) {
    const abriu = !cofre.atual || K.has(cofre.atual)
    // O PIN de um dos aparelhos abre só a chave dele: falta o do outro para juntar tudo
    const outra = await faltaChave(K)
    if (!abriu) {
      await acertar(K)
      poe({ outra: true })
      return 'sim'
    }
    if (Object.entries(cofre.K).some(([k, x]) => k !== cofre!.atual && K.has(k) && 'pin' in x)) {
      const c: Cofre = { ...cofre, K: { ...cofre.K } }
      await prender(c, K)
      mexendo = true
      await guardar(c).finally(() => (mexendo = false))
      cofre = c
    }
    await acertar(K)
    const E = await esquecidas()
    if ((await arruma(E)) && E.length) trocouCofre(E)
    poe({ outra })
  }
  if (codigo) {
    if (cofre) poe({ aberta: true })
    await desligar()
  } else {
    if (antigo) pinDaVez = s
    poe({ aberta: true })
  }
  return 'sim'
}
export function fechar() {
  pinDaVez = ''
  poe({ aberta: false })
  // Só as chaves livres continuam na memória
  if (cofre) abrirCofre(cofre, '').then(acertar)
}
let saiu = 0
if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saiu = Date.now()
    else if (estado.aberta && Date.now() - saiu > FECHA_DEPOIS) fechar()
  })

import { chacha20poly1305 } from '@noble/ciphers/chacha.js'
import type { DBCore, DBCoreMutateRequest, DBCoreTransaction, Middleware } from 'dexie'
import type { Linha, Valor } from './esquema'

/* Com o PIN criado, cada célula de Dinheiro, de Atendimentos e da Psicóloga fica cifrada no aparelho, no backup e na cópia do servidor.
   Quem lê e grava linhas pelo Dexie não percebe: com o cofre aberto, os valores entram fechados e saem abertos;
   com ele fechado, saem como estão guardados. A cifra é célula a célula para dois aparelhos juntarem mudanças sem abrir.
   Uma célula cifrada é um texto: \u0001 + nome da chave (6) + ":" + base64(12 bytes sorteados + valor cifrado). */
const DE_SEMPRE = ['m-dinheiro', 'm-atendimentos', 'm-clientes', 'm-servicos', 'm-topicos', 'm-reflexoes', 'm-blocos']
/** As planilhas cujas células o PIN cifra: as destes módulos e as que a pessoa pôs dentro deles (app/tranca.ts) */
export const PROTEGIDAS = new Set(DE_SEMPRE)
/** Troca a lista das que a pessoa pôs lá dentro. Diz quais entraram e quais saíram */
export function poeProtegidas(ids: string[]): { entrou: string[]; saiu: string[] } {
  const N = new Set([...DE_SEMPRE, ...ids])
  const entrou = [...N].filter(i => !PROTEGIDAS.has(i))
  const saiu = [...PROTEGIDAS].filter(i => !N.has(i))
  entrou.forEach(i => PROTEGIDAS.add(i))
  saiu.forEach(i => PROTEGIDAS.delete(i))
  return { entrou, saiu }
}
const MARCA = '\u0001'
export const cifrada = (v: unknown): v is string => typeof v === 'string' && v.startsWith(MARCA)
const chaveDe = (v: string) => v.slice(1, 7)

/** Chaves abertas nesta sessão, pelo nome. Some tudo ao fechar */
const chaves = new Map<string, Uint8Array>()
let atual = ''
/** Qual chave fecha o que for gravado; vazio quando não há PIN */
export function poeChaves(K: Map<string, Uint8Array>, qual: string) {
  chaves.clear()
  for (const [k, b] of K) chaves.set(k, b)
  atual = qual
}
export const chaveAtual = () => atual
export const chaveAberta = (k: string) => chaves.get(k)
export const abertas = () => chaves

export const b64 = (u: Uint8Array) => {
  let s = ''
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768))
  return btoa(s)
}
export const deB64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const texto = new TextEncoder()
const le = new TextDecoder()

export function fechaCelula(linha: string, col: string, v: Valor, qual = atual): Valor {
  const k = chaves.get(qual)
  if (!k || (cifrada(v) && chaveDe(v) === qual)) return v
  const aberto = cifrada(v) ? abreCelula(linha, col, v) : v
  if (cifrada(aberto)) return v
  const sorte = crypto.getRandomValues(new Uint8Array(12))
  const c = chacha20poly1305(k, sorte, texto.encode(linha + '/' + col)).encrypt(texto.encode(JSON.stringify(aberto)))
  const u = new Uint8Array(12 + c.length)
  u.set(sorte)
  u.set(c, 12)
  return MARCA + qual + ':' + b64(u)
}
/** O valor aberto, ou o próprio texto cifrado quando falta a chave */
export function abreCelula(linha: string, col: string, v: Valor, com = chaves): Valor {
  if (!cifrada(v)) return v
  const k = com.get(chaveDe(v))
  if (!k) return v
  try {
    const u = deB64(v.slice(8))
    return JSON.parse(le.decode(chacha20poly1305(k, u.subarray(0, 12), texto.encode(linha + '/' + col)).decrypt(u.subarray(12)))) as Valor
  } catch {
    return v
  }
}
type ComCelulas = { id: string; base: string; v: Record<string, Valor> }
const cada = <T extends ComCelulas>(l: T, f: (id: string, c: string, v: Valor) => Valor): T => {
  let mudou = false
  const v: Record<string, Valor> = {}
  for (const c in l.v) {
    v[c] = f(l.id, c, l.v[c]!)
    if (v[c] !== l.v[c]) mudou = true
  }
  return mudou ? { ...l, v } : l
}
const temCifrada = (l: ComCelulas) => {
  for (const c in l.v) if (cifrada(l.v[c])) return true
  return false
}
// Quem decide é a célula, não a planilha: uma que acabou de sair do Dinheiro ainda pode ter células fechadas
export const abreLinha = <T extends ComCelulas>(l: T, com = chaves): T => (l && com.size && temCifrada(l) ? cada(l, (i, c, v) => abreCelula(i, c, v, com)) : l)
export const fechaLinha = <T extends ComCelulas>(l: T): T => (l && atual && PROTEGIDAS.has(l.base) ? cada(l, fechaCelula) : l)
/** Células que não estão do jeito certo: abertas com o PIN ligado, ou cifradas com outra chave ou sem PIN. Só as que dá para acertar agora */
export const fora = (l: ComCelulas): string[] => {
  const quer = PROTEGIDAS.has(l.base) ? atual : ''
  if (quer && !chaves.has(quer)) return []
  return Object.keys(l.v).filter(c => (cifrada(l.v[c]) ? chaveDe(l.v[c] as string) !== quer && chaves.has(chaveDe(l.v[c] as string)) : !!quer))
}
/** Para a memória e as telas: o que está fechado não existe */
export const semFechadas = <T extends ComCelulas>(l: T): T => (temCifrada(l) ? { ...l, v: Object.fromEntries(Object.entries(l.v).filter(([, v]) => !cifrada(v))) } : l)
export const temFechada = temCifrada
export const nomesFechados = (L: ComCelulas[]) => new Set(L.flatMap(l => Object.values(l.v).filter(cifrada).map(chaveDe)))

/** Transações que querem os valores como estão guardados: backup, envio e troca de chave */
const cruas = new WeakSet<object>()
export const crua = (t: { idbtrans: IDBTransaction }) => void cruas.add(t.idbtrans)

export const cofre: Middleware<DBCore> = {
  stack: 'dbcore',
  name: 'cofre',
  create: base => ({
    ...base,
    table(nome) {
      const t = base.table(nome)
      if (nome !== 'linhas') return t
      const abre = (tr: DBCoreTransaction, x: unknown) => (x && !cruas.has(tr) ? abreLinha(x as Linha) : x)
      return {
        ...t,
        mutate: (q: DBCoreMutateRequest) => t.mutate((q.type === 'put' || q.type === 'add') && !cruas.has(q.trans) ? { ...q, values: q.values.map(l => fechaLinha(l as Linha)) } : q),
        get: q => t.get(q).then(x => abre(q.trans, x)),
        getMany: q => t.getMany(q).then(L => L.map(x => abre(q.trans, x))),
        query: q => t.query(q).then(r => (q.values && chaves.size && !cruas.has(q.trans) ? { ...r, result: r.result.map(x => abreLinha(x as Linha)) } : r)),
        openCursor: q =>
          t.openCursor(q).then(c => {
            if (!c || !q.values || !chaves.size || cruas.has(q.trans)) return c
            return Object.create(c, { value: { get: () => abreLinha(c.value as Linha) } })
          }),
      }
    },
  }),
}

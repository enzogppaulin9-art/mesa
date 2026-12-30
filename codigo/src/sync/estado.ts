import { useSyncExternalStore } from 'react'
import { aviso } from '../app/avisos'
import { arruma } from '../app/tranca'
import { bd } from '../dados/banco'
import { fotografar } from '../dados/copia'
import { aoGravar, sinc } from '../dados/gravar'
import { aparelho } from '../dados/relogio'
import { ouvirElo, pontePronta, type PonteElo } from '../elo/caderno'
import { chavesDe, sha, type Chaves } from './cifra'
import { rebaixar } from './sementes'
import { pedir, supabase } from './supabase'
import { ErroSync, type Falha, type SyncAdapter } from './SyncAdapter'
import { comecarLigacao, darVolta, leLigacao, levarArquivos, poeLigacao, type Ligacao } from './volta'

/* Quando sincronizar, e o que dizer sobre isso. Roda sozinho: ao abrir, ao voltar para o app, quando a internet volta,
   pouco depois de cada mudança e, com o app na tela, de tempos em tempos para trazer o que veio do outro aparelho. */
export interface Estado {
  pronta: boolean
  ligada: boolean
  roda: boolean
  erro: Falha | ''
  ult: number
  /** Mudanças daqui que ainda não foram */
  falta: number
  cheio: boolean
  url?: string
}
let e: Estado = { pronta: false, ligada: false, roda: false, erro: '', ult: 0, falta: 0, cheio: false }
const ouvintes = new Set<() => void>()
const poe = (m: Partial<Estado>) => {
  e = { ...e, ...m }
  ouvintes.forEach(f => f())
}
export const useSinc = () =>
  useSyncExternalStore(
    f => {
      ouvintes.add(f)
      return () => void ouvintes.delete(f)
    },
    () => e,
  )
export const estadoSinc = () => e
export const DIZ: Record<Falha, string> = {
  semrede: 'Sem internet agora. As mudanças ficam guardadas aqui e vão quando ela voltar.',
  mudo: 'O servidor não respondeu. Tento de novo sozinho.',
  pausado: 'O servidor dorme depois de uma semana sem uso. Abra o caderno online uma vez: ele acorda em alguns minutos.',
  chave: 'A cópia do servidor foi apagada ou trocada. Ligue este aparelho de novo.',
  cheio: 'O espaço do servidor acabou. O que está nos aparelhos continua guardado.',
  outra: 'Já há uma cópia da Mesa no servidor, feita com outra chave.',
  pedido: 'O servidor não entendeu este envio. Procure uma versão nova da Mesa, aqui embaixo.',
}
const tipo = () => (/Android/.test(navigator.userAgent) ? 'android' : /iPhone|iPad/.test(navigator.userAgent) ? 'ios' : /Windows/.test(navigator.userAgent) ? 'windows' : /Mac/.test(navigator.userAgent) ? 'mac' : 'outro')

let k: Chaves | null = null
const chaves = async (l: Ligacao) => (k?.seg === l.seg ? k : (k = await chavesDe(l.seg)))
const servidor = async (l: Ligacao): Promise<SyncAdapter> => supabase(l, (await chaves(l)).entra, aparelho(), tipo())
const canal = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('mesa-sinc')

let rodando: Promise<void> | null = null
let deNovo = false
let falhas = 0
let relogio = 0
let arquivosEm = 0
let aplicando = false
const agenda = (ms: number) => {
  clearTimeout(relogio)
  relogio = window.setTimeout(() => void sincronizar(), ms)
}
/** Uma janela por vez: com duas abertas, a outra espera */
const comTranca = <T>(f: () => Promise<T>): Promise<T | null> => (navigator.locks ? navigator.locks.request('mesa-sinc', { ifAvailable: true }, async t => (t ? f() : null)) as Promise<T | null> : f())

export function sincronizar(pediu = false): Promise<void> {
  if (rodando) {
    deNovo = true
    return rodando
  }
  return (rodando = uma(pediu).finally(() => {
    rodando = null
    if (deNovo) (deNovo = false), agenda(300)
  }))
}
async function uma(pediu: boolean) {
  clearTimeout(relogio)
  const l = await leLigacao()
  if (!l?.seg) return
  if (!navigator.onLine) return poe({ erro: 'semrede', roda: false })
  poe({ roda: true })
  try {
    const foi = await comTranca(async () => {
      const A = await servidor(l)
      aplicando = true
      const f = await darVolta(A, await chaves(l), __FEITO__).finally(() => (aplicando = false))
      if (f.recebeu) await arruma()
      if (f.conflitos) aviso(f.conflitos === 1 ? 'O mesmo item mudou em dois aparelhos. Veja qual fica.' : `${f.conflitos} itens mudaram em dois aparelhos. Veja quais ficam.`, 'Ver', () => (location.hash = '#/conflitos'))
      return A
    })
    // Outra janela da Mesa está cuidando disso
    if (!foi) return poe({ roda: false, ...(pediu && { erro: '' }) })
    falhas = 0
    poe({ roda: false, erro: '', ult: Date.now(), ligada: true, falta: await bd.fila.count() })
    if (pediu || Date.now() - arquivosEm > 6e5) {
      arquivosEm = Date.now()
      const r = await levarArquivos(foi, await chaves(l), id => dispatchEvent(new CustomEvent('mesa-anexo', { detail: id })), () => navigator.onLine)
      poe({ cheio: r.cheio })
    }
  } catch (x) {
    const cod = x instanceof ErroSync ? x.cod : 'mudo'
    if (!(x instanceof ErroSync)) console.error(x)
    falhas++
    poe({ roda: false, erro: cod, falta: await bd.fila.count() })
    // O Caderno trocou de chave neste aparelho: a Mesa acompanha
    if (cod === 'chave' && (await acompanhar(l))) return agenda(500)
  } finally {
    if (!e.erro || !['chave', 'outra', 'pedido'].includes(e.erro)) if (!document.hidden) agenda(e.erro ? Math.min(3e5, 5000 * 2 ** falhas) : 40000)
  }
}
async function acompanhar(l: Ligacao): Promise<boolean> {
  const p = await pontePronta()
  if (!p || p.seg === l.seg) return false
  return (await ligar(p)) === ''
}

// ---- ligar e desligar ----
/** Liga pelo Caderno deste aparelho. Devolve a falha, ou nada se deu certo */
export async function ligar(p: PonteElo, trocar = false): Promise<Falha | ''> {
  try {
    const r = await sha((await chavesDe(p.seg)).entra)
    await pedir(p, p.entra, 'liga', r, trocar ? 1 : 0)
    await entrar({ ref: p.ref, chave: p.chave, seg: p.seg, url: p.url })
    return ''
  } catch (x) {
    if (!(x instanceof ErroSync)) console.error(x)
    return x instanceof ErroSync ? x.cod : 'mudo'
  }
}
async function entrar(d: { ref: string; chave: string; seg: string; url?: string }) {
  const antes = await leLigacao()
  // Antes da primeira junção, uma cópia de tudo como estava
  if (!antes?.era) {
    await fotografar('antes')
    await rebaixar()
  }
  await comecarLigacao(d)
  canal?.postMessage('ligou')
  falhas = arquivosEm = 0
  poe({ ligada: true, erro: '', url: d.url })
  await sincronizar(true)
}
const b64url = (s: string) => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
/** Para um aparelho sem o Caderno: um link que traz a chave dentro. A parte depois do # não sai do navegador */
export async function linkDeLigar(): Promise<string> {
  const l = (await leLigacao())!
  return `${location.origin}${location.pathname}#/ligar/${b64url(JSON.stringify([l.ref, l.chave, l.seg, l.url ?? '']))}`
}
export function lerLink(s: string): { ref: string; chave: string; seg: string; url?: string } | null {
  try {
    const t = s.trim().replace(/^.*#\/ligar\//, '')
    const [ref, chave, seg, url] = JSON.parse(atob(t.replace(/-/g, '+').replace(/_/g, '/'))) as string[]
    if (!/^[a-z0-9]{20}$/.test(ref!) || !/^[\w.-]{20,400}$/.test(chave!) || !/^[\w-]{20,100}$/.test(seg!)) return null
    return { ref: ref!, chave: chave!, seg: seg!, url: /^https:\/\//.test(url ?? '') ? url : undefined }
  } catch {
    return null
  }
}
export async function ligarPorLink(d: NonNullable<ReturnType<typeof lerLink>>): Promise<Falha | ''> {
  try {
    await supabase(d, (await chavesDe(d.seg)).entra, aparelho(), tipo()).aparelhos()
    await entrar(d)
    return ''
  } catch (x) {
    return x instanceof ErroSync ? x.cod : 'mudo'
  }
}
export async function desligarAparelho() {
  const l = await leLigacao()
  if (!l?.seg) return
  const A = await servidor(l)
  await poeLigacao({ ...l, seg: '' })
  k = null
  clearTimeout(relogio)
  canal?.postMessage('desligou')
  poe({ ligada: false, erro: '', falta: 0 })
  await A.sair(aparelho()).catch(() => {})
}
/** Apaga a cópia cifrada do servidor. O que está nos aparelhos não muda */
export async function apagarDoServidor() {
  const l = await leLigacao()
  if (!l?.seg) return
  await (await servidor(l)).apagarTudo()
  await poeLigacao({ ...l, seg: '' })
  k = null
  clearTimeout(relogio)
  canal?.postMessage('desligou')
  poe({ ligada: false, erro: '', falta: 0 })
}
export const listaAparelhos = async () => {
  const l = await leLigacao()
  return l?.seg ? (await servidor(l)).aparelhos() : null
}

export async function comecarSinc() {
  const l = await leLigacao()
  // Ligado alguma vez: a fila continua anotando o que é preciso para juntar, mesmo desligado
  sinc.ligada = !!l
  poe({ pronta: true, ligada: !!l?.seg, url: l?.url, falta: l?.seg ? await bd.fila.count() : 0 })
  if (l?.seg) agenda(600)
  aoGravar(A => {
    if (!e.ligada || aplicando) return
    void bd.fila.count().then(falta => poe({ falta }))
    if (A.some(a => a.tabela === 'anexos')) arquivosEm = 0
    if (!e.erro || e.erro === 'semrede') agenda(4000)
  })
  const ja = () => e.ligada && agenda(300)
  addEventListener('online', ja)
  addEventListener('offline', () => e.ligada && poe({ erro: 'semrede' }))
  document.addEventListener('visibilitychange', () => {
    if (!e.ligada) return
    // Saindo do app: manda já o que falta, o Android pode congelar a página
    if (!document.hidden || e.falta) void sincronizar()
  })
  if (canal)
    canal.onmessage = async m => {
      const n = await leLigacao()
      sinc.ligada = !!n
      poe({ ligada: !!n?.seg, erro: '' })
      if (m.data === 'ligou') agenda(500)
    }
  ouvirElo(() => {
    // O Caderno foi ligado ou trocou o endereço do online
    void pontePronta().then(async p => {
      const n = await leLigacao()
      if (p?.url && n?.seg === p.seg && n.url !== p.url) await poeLigacao({ ...n, url: p.url }), poe({ url: p.url })
    })
  })
}

import { bd, leConf, poeConf } from '../dados/banco'
import { GRANDE } from '../dados/arquivos'
import { sinc } from '../dados/gravar'
import { aplicar, confirmar, juntarEnvio, lerPacote, porTudoNaFila, type Pacote } from './aplica'
import { abrir, abrirObj, fechar, fecharObj, nomeArquivo, nomeDe, type Chaves } from './cifra'
import { ErroSync, type Item, type SyncAdapter } from './SyncAdapter'

/* Uma volta da sincronização: lê o que há de novo, junta com o que mudou aqui e manda o resultado.
   Se outro aparelho mandou algo nesse meio-tempo, o servidor recusa e a volta recomeça. Sem tela e sem relógio, para os testes. */
export interface Ligacao {
  ref: string
  chave: string
  /** Vazio quando a pessoa desligou este aparelho; o resto fica, para voltar de onde parou */
  seg: string
  rev: number
  era: string
  /** Endereço do caderno online, para os pedidos ao Claude */
  url?: string
  /** Chegou algo que esta versão da Mesa não entende: quando ela for atualizada, lê tudo de novo */
  fora?: string
}
export const leLigacao = () => leConf<Ligacao>('sinc')
export const poeLigacao = (l: Ligacao) => poeConf('sinc', l)

const LOTE = 1_500_000
/** Antes de juntar: grava o que está sendo digitado. A tela pode pedir para esperar a pessoa parar */
export const antesDeJuntar = new Set<(paginas: string[]) => Promise<void> | void>()

const aosPoucos = async <A, B>(L: A[], f: (a: A) => Promise<B>, n = 64) => {
  const R: B[] = []
  for (let i = 0; i < L.length; i += n) R.push(...(await Promise.all(L.slice(i, i + n).map(f))))
  return R
}

export interface Feito {
  recebeu: number
  mandou: number
  conflitos: number
  paginas: string[]
}
export async function darVolta(A: SyncAdapter, k: Chaves, versao = ''): Promise<Feito> {
  const feito: Feito = { recebeu: 0, mandou: 0, conflitos: 0, paginas: [] }
  for (let vez = 0; vez < 12; vez++) {
    let l = (await leLigacao())!
    if (l.fora !== undefined && l.fora !== versao) l = { ...l, rev: 0, fora: undefined }

    // ---- ler ----
    const I: Item[] = []
    let ate = 0
    let depois = ''
    let desde = l.rev
    for (;;) {
      const r = await A.ler(desde, ate, depois)
      if (r.era !== l.era) {
        // Primeira vez, ou a cópia do servidor foi apagada e criada de novo
        await porTudoNaFila(!l.era)
        l = { ...l, era: r.era, rev: 0 }
        await poeLigacao(l)
        if (desde > 0) {
          I.length = desde = ate = 0
          depois = ''
          continue
        }
      }
      I.push(...r.itens)
      ate = r.ate
      if (!r.mais || !r.itens.length) break
      depois = r.itens.at(-1)![0]
    }

    // ---- juntar ----
    let fora = l.fora
    const P: Pacote[] = []
    for (const p of await aosPoucos(I, async ([n, v]) => {
      try {
        return lerPacote(await abrirObj(k, n, v))
      } catch {
        return null
      }
    }))
      if (p) P.push(p)
      else fora = versao
    if (P.length) {
      const paginas = P.filter(p => p.t === 'paginas').map(p => p.id)
      for (const f of antesDeJuntar) await f(paginas)
      const r = await aplicar(P)
      feito.recebeu += P.length
      feito.conflitos += r.conflitos
      feito.paginas.push(...r.paginas)
    }
    l = { ...l, rev: ate, fora }
    await poeLigacao(l)

    // ---- mandar ----
    let mudou = false
    for (;;) {
      const E = await juntarEnvio()
      if (!E.length) break
      const L: Item[] = []
      let s = 0
      let n = 0
      // Cifra em grupos e para quando encher um envio
      while (n < E.length && s < LOTE) {
        const G = E.slice(n, n + 64)
        for (const x of await Promise.all(G.map(async e => [await nomeDe(k, e.p.t, e.p.id), e.p] as const))) {
          const v = await fecharObj(k, x[0], x[1])
          if (s && s + v.length > LOTE * 2) break
          L.push([x[0], v])
          s += v.length + 40
          n++
        }
        if (n % 64) break
      }
      const foi = E.slice(0, n)
      const rev = await A.mandar(l.rev, L)
      if (rev === null) {
        mudou = true
        break
      }
      await confirmar(foi)
      feito.mandou += foi.length
      l = { ...l, rev }
      await poeLigacao(l)
      const sairam = foi.filter(e => e.p.t === 'anexos' && e.p.x !== undefined)
      if (sairam.length) await A.tirarArquivos(await Promise.all(sairam.map(e => nomeArquivo(k, e.p.id))))
    }
    if (!mudou) return feito
    await new Promise(r => setTimeout(r, 80 + Math.random() * 400 * (vez + 1)))
  }
  throw new ErroSync('mudo')
}

/** Leva e traz os arquivos das páginas, um de cada vez. Os grandes ficam só no aparelho */
export async function levarArquivos(A: SyncAdapter, k: Chaves, chegou: (id: string) => void, continua = () => true): Promise<{ foram: number; vieram: number; cheio: boolean }> {
  const R = { foram: 0, vieram: 0, cheio: false }
  const F = (await bd.anexos.toArray()).filter(a => !a.lixo && a.bytes <= GRANDE)
  if (!F.length) return R
  const la = await A.arquivos()
  const aqui = new Set(await bd.arquivos.toCollection().primaryKeys())
  for (const a of F.sort((x, y) => y.criado - x.criado)) {
    if (!continua()) break
    const n = await nomeArquivo(k, a.id)
    if (aqui.has(a.id)) {
      if (la.has(n) || R.cheio) continue
      const b = (await bd.arquivos.get(a.id))?.blob
      if (!b) continue
      try {
        await A.mandarArquivo(n, await fechar(k, 'a/' + n, new Uint8Array(await b.arrayBuffer())))
        R.foram++
      } catch (e) {
        if (!(e instanceof ErroSync) || e.cod !== 'cheio') throw e
        R.cheio = true
      }
    } else if (la.has(n)) {
      const t = await A.lerArquivo(n)
      if (!t) continue
      const u = await abrir(k, 'a/' + n, t).catch(() => null)
      if (!u) continue
      await bd.arquivos.put({ id: a.id, blob: new Blob([u as BlobPart], { type: a.tipo }) })
      R.vieram++
      chegou(a.id)
    }
  }
  return R
}
/** Quantos arquivos não viajam por serem grandes */
export const grandes = () => bd.anexos.filter(a => !a.lixo && a.bytes > GRANDE).count()

/** Já ligado antes nesta mesma cópia? Continua de onde parou */
export async function comecarLigacao(d: Omit<Ligacao, 'rev' | 'era'>) {
  const a = await leLigacao()
  const mesma = a?.ref === d.ref
  await poeLigacao({ ...d, rev: mesma ? a.rev : 0, era: mesma ? a.era : '' })
  sinc.ligada = true
}

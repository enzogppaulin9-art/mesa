import { ErroSync, type Falha, type Item, type SyncAdapter } from './SyncAdapter'

/* Conversa com a função mesa() do Supabase (servidor/mesa.sql). Pedidos e respostas são texto puro separado por "|" */
export interface Destino {
  ref: string
  chave: string
}
const PARTE = 1_500_000

export async function pedir(d: Destino, entra: string, f: string, ...a: (string | number)[]): Promise<string> {
  const q = a.join('|')
  if (!/^[a-z0-9]{20}$/.test(d.ref) || /[^A-Za-z0-9+/=_.:,;|@-]/.test(q)) throw new ErroSync('pedido')
  let r: Response
  let t: string
  try {
    r = await fetch(`https://${d.ref}.supabase.co/rest/v1/rpc/mesa`, {
      method: 'POST',
      headers: { apikey: d.chave, 'content-type': 'application/json' },
      body: JSON.stringify({ s: entra, f, a: q }),
      signal: AbortSignal.timeout(90000),
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    })
    t = await r.text()
  } catch {
    throw new ErroSync(navigator.onLine ? 'mudo' : 'semrede')
  }
  if (!r.ok) throw new ErroSync(r.status === 540 ? 'pausado' : 'mudo')
  // Sem expressão regular: a resposta pode ter milhões de letras
  const i = t.indexOf('CAD1|')
  const j = t.lastIndexOf('|FIM')
  if (i < 0 || j < i) throw new ErroSync('mudo')
  const m = t.slice(i + 5, j)
  if (m.startsWith('erro|')) throw new ErroSync(m.slice(5) as Falha)
  return m
}
const corta = (s: string, n: number) => {
  const P: string[] = []
  let i = 0
  while (P.length < n) {
    const j = s.indexOf('|', i)
    P.push(s.slice(i, j))
    i = j + 1
  }
  return [...P, s.slice(i)]
}
export const itensDe = (s: string): Item[] => (s ? s.split(';').map(x => x.split(',') as Item) : [])
const lista = (s: string) => (s ? s.split(';') : [])

export function supabase(d: Destino, entra: string, ap: string, tipo: string): SyncAdapter {
  const p = (f: string, ...a: (string | number)[]) => pedir(d, entra, f, ...a)
  return {
    async ler(desde, ate, depois) {
      const [a, mais, era, I] = corta(await p('le', ap, tipo, desde, ate, depois, PARTE), 3)
      return { ate: +a!, mais: mais === '1', era: era!, itens: itensDe(I!) }
    },
    async mandar(rev, itens) {
      const [diz, n] = (await p('poe', rev, itens.map(x => x.join(',')).join(';'))).split('|')
      return diz === 'ok' ? +n! : null
    },
    async arquivos() {
      return new Set(lista(corta(await p('arqs'), 1)[1]!))
    },
    async lerArquivo(nome) {
      let r = ''
      for (let i = 0, de = 1; i < de; i++) {
        const [n, t] = corta(await p('arq_le', nome, i), 1)
        de = +n!
        if (!de || !t) return null
        r += t
      }
      return r
    },
    async mandarArquivo(nome, t) {
      const de = Math.ceil(t.length / PARTE)
      for (let i = 0; i < de; i++) await p('arq_poe', nome, i, de, t.slice(i * PARTE, (i + 1) * PARTE))
    },
    async tirarArquivos(L) {
      for (let i = 0; i < L.length; i += 200) await p('arq_tira', L.slice(i, i + 200).join(';'))
    },
    async aparelhos() {
      const [b, L] = corta(await p('quem'), 1)
      return { bytes: +b!, L: itensDe(L!).map(x => ({ ap: x[0], tipo: x[1], visto: +(x as unknown as string[])[2]! * 1000 })) }
    },
    sair: async a => void (await p('sai', a)),
    apagarTudo: async () => void (await p('apaga', '')),
  }
}

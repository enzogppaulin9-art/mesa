import { useEffect, useMemo, useRef, useState } from 'react'
import { aviso, fazer } from '../../app/avisos'
import { ir } from '../../app/rota'
import type { Dia } from '../../dados/datas'
import type { Linha, Valor } from '../../dados/esquema'
import { gravar, type Mudanca } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { useMotor } from '../../dados/useMotor'
import { folha } from '../../dados/vivo'
import { celulas, garantir, novaLinhaDe } from '../nucleo/modulo'
import { DA_SESSAO, entre, montar, pedacos, porParagrafo, vazio, type Bloco, type Reflexao, type Topico, type Tudo } from './contas'

// Lidas como estão: um texto que começa com "=" é só um texto, não uma conta
function useCruas(base: string): Linha[] | null {
  const a = useMotor(base)
  return a && folha(base)?.tudo ? a.p.linhas : null
}
/** null enquanto as linhas chegam ou quando nada foi criado ainda */
export function useTudo(): Tudo | null {
  const T = useCruas('m-topicos')
  const R = useCruas('m-reflexoes')
  const B = useCruas('m-blocos')
  return useMemo(() => (T && R && B ? montar(T, R, B) : null), [T, R, B])
}

type Celulas = Record<string, Valor | undefined>
export const mudaBloco = (id: string, v: Celulas, diz?: string) => fazer(gravar([celulas(id, v)]), diz)
const linha = (base: string, v: Celulas, id = novoId(), ordem?: number): Mudanca => {
  const m = novaLinhaDe(base, v, id)
  return ordem === undefined ? m : ({ ...m, campos: { ...m.campos, ordem } } as Mudanca)
}

// ---- o campo que guarda sozinho ----
const indo = new Set<Promise<unknown>>()
const tudoGuardado = () => Promise.all([...indo])
/** Guarda um instante depois de a pessoa parar de escrever, ao sair do campo, da tela e do app */
export function useEscrito(valor: string, guarda: (s: string) => Promise<boolean>) {
  const [s, poe] = useState<string | null>(null)
  const r = useRef({ s: null as string | null, ja: null as string | null, guarda, relogio: 0, dentro: false })
  r.current.guarda = guarda
  const salva = async () => {
    const c = r.current
    clearTimeout(c.relogio)
    if (c.s === null || c.s === c.ja) return
    const vai = (c.ja = c.s)
    const p = c.guarda(vai).then(ok => void (!ok && c.ja === vai && (c.ja = null)))
    indo.add(p)
    await p.finally(() => indo.delete(p))
  }
  useEffect(() => {
    const some = () => document.hidden && void salva()
    document.addEventListener('visibilitychange', some)
    addEventListener('pagehide', some)
    return () => {
      document.removeEventListener('visibilitychange', some)
      removeEventListener('pagehide', some)
      void salva()
    }
  }, [])
  const larga = () => {
    const c = r.current
    clearTimeout(c.relogio)
    c.s = c.ja = null
    poe(null)
  }
  return {
    valor: s ?? valor,
    salva,
    larga,
    campo: {
      value: s ?? valor,
      onChange: (e: { target: { value: string } }) => {
        const c = r.current
        c.s = e.target.value
        poe(c.s)
        clearTimeout(c.relogio)
        c.relogio = window.setTimeout(salva, 700)
      },
      onFocus: () => void (r.current.dentro = true),
      onBlur: async () => {
        r.current.dentro = false
        await salva()
        // O que não foi guardado continua à vista
        if (!r.current.dentro && r.current.s === r.current.ja) larga()
      },
    },
  }
}

// ---- escrever ----
/** O bloco que deve receber o cursor assim que aparecer */
export const foco = { id: '' }
const doBloco = (r: string, hoje: Dia, v: Celulas = {}, ordem?: number, id = novoId()) => linha('m-blocos', { reflexao: [r], data: hoje, ...v }, id, ordem)
const erro = (e: unknown) => (console.error(e), aviso('Não consegui criar. Tente de novo.'))

/** Criadas agora, por um toque: se nada for escrito, somem ao sair. Uma sessão marcada para um dia fica */
const nascidas = new Set<string>()
export async function novaReflexao(hoje: Dia, sessao = false) {
  try {
    await garantir('psicologa')
    const id = novoId()
    const B = (sessao ? DA_SESSAO : ['']).map(nome => doBloco(id, hoje, { nome: nome || undefined }))
    await gravar([linha('m-reflexoes', { data: hoje, tipo: sessao ? 'sessao' : 'reflexao' }, id), ...B])
    foco.id = B[0]!.id
    nascidas.add(id)
    ir('psicologa/r-' + id)
  } catch (e) {
    erro(e)
  }
}
/** A sessão marcada ganha os blocos dela quando chega a hora de escrever */
export async function abrirSessao(r: Reflexao, hoje: Dia) {
  if (!r.B.length) {
    const B = DA_SESSAO.map(nome => doBloco(r.id, hoje, { nome }))
    if (!(await fazer(gravar(B)))) return
    foco.id = B[0]!.id
  }
  ir('psicologa/r-' + r.id)
}
/** Um bloco a mais no fim. Se o último está vazio, usa ele */
export async function maisBloco(r: Reflexao, hoje: Dia, nome = '') {
  await tudoGuardado()
  const u = r.B.at(-1)
  if (u && !u.texto.trim() && !u.nome.trim()) {
    foco.id = ''
    if (nome) await mudaBloco(u.id, { nome })
    document.querySelector<HTMLElement>(`[data-bloco="${u.id}"] [data-texto]`)?.focus()
    return
  }
  const m = doBloco(r.id, hoje, { nome: nome || undefined })
  foco.id = m.id
  await fazer(gravar([m]))
}
/** Parte um bloco em dois no cursor, ou em um por parágrafo */
export async function dividir(r: Reflexao, b: Bloco, texto: string, cursor: number | null, paragrafos = false) {
  const P = paragrafos ? porParagrafo(texto) : pedacos(texto, cursor)
  if (!P || P.length < 2) return void aviso(paragrafos ? 'Este bloco só tem um parágrafo.' : 'Toque no texto, no ponto em que ele deve se dividir, e depois em Dividir.')
  await tudoGuardado()
  const i = r.B.findIndex(x => x.id === b.id)
  const O = entre(b.ordem, r.B[i + 1]?.ordem, P.length - 1)
  const novos = P.slice(1).map((t, k) => doBloco(r.id, b.data, { texto: t, topico: b.topicos.length ? b.topicos : undefined, levar: b.levar || undefined }, O[k]))
  return fazer(gravar([celulas(b.id, { texto: P[0] }), ...novos]), P.length === 2 ? 'Bloco dividido em dois.' : `Bloco dividido em ${P.length}.`)
}
export async function juntar(r: Reflexao, b: Bloco) {
  const i = r.B.findIndex(x => x.id === b.id)
  if (i < 1) return
  await tudoGuardado()
  const L = folha('m-blocos')?.linhas
  const de = (id: string) => String(L?.find(l => l.id === id)?.v.texto ?? '').trim()
  const a = r.B[i - 1]!
  const T = [...new Set([...a.topicos, ...b.topicos])]
  // O título do de baixo não se perde: vira a primeira linha
  const texto = [de(a.id), [a.nome ? b.nome : '', de(b.id)].filter(Boolean).join('\n')].filter(Boolean).join('\n\n')
  return fazer(gravar([celulas(a.id, { texto, nome: a.nome || b.nome || undefined, topico: T.length ? T : undefined, levar: a.levar || b.levar || undefined }), { tabela: 'linhas', id: b.id, campos: null }]), 'Blocos juntos.')
}
export const excluirBloco = (b: Bloco) => fazer(gravar([{ tabela: 'linhas', id: b.id, campos: { lixo: Date.now() } }]), 'Na lixeira por 30 dias.')
export const excluirReflexao = (r: Reflexao) => fazer(gravar([r.id, ...r.B.map(b => b.id)].map((id): Mudanca => ({ tabela: 'linhas', id, campos: { lixo: Date.now() } }))), r.sessao ? 'Sessão na lixeira por 30 dias.' : 'Reflexão na lixeira por 30 dias.')

/** Ao sair: o que ficou sem nada escrito não ocupa lugar */
export async function limpar(id: string) {
  await new Promise(k => setTimeout(k))
  await tudoGuardado()
  const l = folha('m-reflexoes')?.linhas.find(l => l.id === id)
  if (!l) return
  const [r] = montar([], [l], folha('m-blocos')?.linhas ?? []).R
  if (!r) return
  const V = r.B.filter(vazio)
  const some = (!r.sessao || nascidas.has(id)) && !r.nome.trim() && V.length === r.B.length
  const M = [...V.map(b => b.id), ...(some ? [id] : [])]
  if (M.length) await gravar(M.map((id): Mudanca => ({ tabela: 'linhas', id, campos: null }))).catch(console.error)
}

// ---- tópicos ----
export const corNova = (T: Topico[]) => {
  const n = Array.from({ length: 8 }, (_, c) => T.filter(t => t.cor === c).length)
  return n.indexOf(Math.min(...n))
}
export async function novoTopico(nome: string, T: Topico[]): Promise<string | null> {
  const n = nome.replace(/\s+/g, ' ').trim().slice(0, 60)
  if (!n) return null
  const ja = T.find(t => t.nome.toLowerCase() === n.toLowerCase())
  if (ja) return ja.id
  await garantir('psicologa')
  const id = novoId()
  return (await fazer(gravar([linha('m-topicos', { nome: n, cor: corNova(T) }, id)]))) ? id : null
}
export const excluirTopico = (t: Topico) => fazer(gravar([{ tabela: 'linhas', id: t.id, campos: { lixo: Date.now() } }]), `${t.nome} saiu. O que você escreveu continua guardado.`)
/** Recordação ou assunto solto. O mesmo id serve para criar e para mudar */
export async function guardarSolto(id: string, novo: boolean, v: Celulas, hoje: Dia, diz?: string) {
  await garantir('psicologa')
  return fazer(gravar([novo ? linha('m-blocos', { data: hoje, ...v }, id) : celulas(id, v)]), diz)
}
export async function marcarSessao(r: Reflexao | undefined, data: Dia, hora: string) {
  await garantir('psicologa')
  return fazer(gravar([r ? celulas(r.id, { data, hora: hora || undefined }) : linha('m-reflexoes', { data, hora: hora || undefined, tipo: 'sessao' })]), 'Sessão marcada.')
}

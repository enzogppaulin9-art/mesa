import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef } from 'react'
import { useHoje } from '../../app/aparelho'
import { fechado, useTranca } from '../../app/tranca'
import { fazer } from '../../app/avisos'
import { bd } from '../../dados/banco'
import { isoDe, somaMeses, type Dia } from '../../dados/datas'
import type { Linha } from '../../dados/esquema'
import { gravar } from '../../dados/gravar'
import { usePaginas } from '../../dados/vivo'
import { useCaderno } from '../../elo/caderno'
import { useHabitos } from '../habitos/usar'
import { useFolhas } from '../nucleo/ganchos'
import { celulas, garantir, novaLinhaDe } from '../nucleo/modulo'
import { andamento, baseDe, fase, fotografada, janela, meta, periodo, type Andamento, type Fase, type Fonte, type Meta } from './medidas'

export interface TudoMetas {
  M: Meta[]
  A: Map<string, Andamento>
  F: Map<string, Fase>
  fonte: Fonte
  criada: Map<string, Dia>
}
export const idProgresso = (m: string, d: Dia) => `pg-${m}-${d.replaceAll('-', '')}`
export const anotar = async (m: Pick<Meta, 'id'>, d: Dia, valor: number, nota?: string) => {
  await garantir('metas')
  return gravar([novaLinhaDe('m-progresso', { data: d, meta: [m.id], valor, nota: nota?.trim() || undefined }, idProgresso(m.id, d))])
}

/** Soma em um dia. O que foi anotado depois dele, no mesmo período, sobe junto */
export const somarEm = async (m: Meta, d: Dia, n: number, registros: Linha[], nota?: string) => {
  await garantir('metas')
  const { ini, fim } = janela(m, d)
  const R = registros.filter(l => (l.v.data as string) >= ini && (l.v.data as string) <= fim).sort((a, b) => ((a.v.data as string) < (b.v.data as string) ? -1 : 1))
  const antes = R.filter(l => (l.v.data as string) <= d).at(-1)
  const conta = (v: unknown) => Math.round(((typeof v === 'number' ? v : (m.cfg.de ?? 0)) + n) * 1000) / 1000
  return gravar([
    novaLinhaDe('m-progresso', { data: d, meta: [m.id], valor: conta(antes?.v.valor), nota: nota?.trim() || (antes?.v.data === d ? antes.v.nota : undefined) }, antes?.v.data === d ? antes.id : idProgresso(m.id, d)),
    ...R.filter(l => (l.v.data as string) > d).map(l => celulas(l.id, { valor: conta(l.v.valor) })),
  ])
}

/** Todas as metas com o andamento de agora. null só enquanto lê */
export function useMetas(): TudoMetas | null {
  const hoje = useHoje()
  const P = usePaginas()
  const tranca = useTranca()
  const estudo = useCaderno()?.estudo
  const habitos = useHabitos()
  const a = useFolhas(['m-metas'])
  const M = useMemo(() => a && a.L('m-metas').filter(l => l.v.nome).map(meta), [a])
  const criada = useMemo(() => new Map((a?.L('m-metas') ?? []).map(l => [l.id, isoDe(new Date(l.criado))])), [a])
  const b = useFolhas(M?.length ? ['m-progresso', ...M.flatMap(m => baseDe(m) ?? [])] : [])
  const tarefas = useLiveQuery(async () => (await bd.tarefas.toArray()).filter(t => t.meta && !t.lixo), [])
  const x = useMemo(() => {
    if (!M || !b || !tarefas || !habitos || !P) return null
    const fonte: Fonte = { hoje, L: b.L, M: b.M, tarefas, habitos, estudo, trancada: base => fechado(P.get(base)?.modulo) }
    const A = new Map(M.map(m => [m.id, andamento(m, M, fonte)]))
    return { M, A, F: new Map(M.map(m => [m.id, fase(m, A.get(m.id)!, hoje, criada.get(m.id))])), fonte, criada }
  }, [M, b, tarefas, habitos, estudo, P, hoje, tranca, criada])

  // Medida que é fotografia: guarda o valor quando ele muda, para ter história e saber se parou
  const guardadas = useRef('')
  useEffect(() => {
    if (!x) return
    const novas = x.M.filter(m => m.estado === 'ativa' && fotografada(m)).flatMap(m => {
      const A = x.A.get(m.id)!
      if (A.erro || A.trancada || A.ini > hoje || A.fim < hoje) return []
      const ja = x.fonte.L('m-progresso').filter(l => (l.v.meta as string[] | undefined)?.[0] === m.id && (l.v.data as string) <= hoje).sort((p, q) => ((p.v.data as string) < (q.v.data as string) ? -1 : 1)).at(-1)
      return ja?.v.valor === A.valor ? [] : [{ m, v: A.valor }]
    })
    const chave = novas.map(n => `${n.m.id}:${n.v}`).join(' ') + hoje
    if (!novas.length || guardadas.current === chave) return
    guardadas.current = chave
    gravar(novas.map(n => novaLinhaDe('m-progresso', { data: hoje, meta: [n.m.id], valor: n.v }, idProgresso(n.m.id, hoje)))).catch(console.error)
  }, [x, hoje])
  return x
}

export const encerrar = (m: Meta, estado: 'feita' | 'guardada', hoje: Dia) =>
  fazer(gravar([celulas(m.id, { estado, fechada: hoje })]), estado === 'feita' ? `${m.nome}: concluída!` : 'Meta arquivada.')
export const reabrir = (m: Meta) => fazer(gravar([celulas(m.id, { estado: 'ativa', fechada: undefined })]), 'Meta reaberta.')
/** Mais um período do mesmo tamanho, contando de hoje */
export const prorrogar = (m: Meta, hoje: Dia) => {
  const fim = m.alcance === 'livre' ? somaMeses(hoje, 1) : periodo(m.alcance, hoje).fim
  return fazer(gravar([celulas(m.id, { fim })]), `Novo prazo: ${fim.split('-').reverse().join('/')}.`)
}

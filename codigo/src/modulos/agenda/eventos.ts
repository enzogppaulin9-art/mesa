import { diasEntre, isoDe, somaDias, type Dia } from '../../dados/datas'
import type { Linha, Tarefa } from '../../dados/esquema'
import type { Resumo } from '../../elo/caderno'
import type { Marcado } from '../atendimentos/usar'
import { nomeCheio } from '../treino/nomes'
import { diaDe, estadoDe, NOME, tipoDe } from '../treino/plano'

/* O que entra na agenda e onde cada coisa fica no desenho do dia. Aqui o dia é o do calendário, da meia-noite
   à meia-noite, como no Google Agenda */
export interface Evento {
  k: string
  tipo: 'aula' | 'prova' | 'entrega' | 'outro' | 'tarefa' | 'atende' | 'treino'
  titulo: string
  dia: Dia
  /** Minutos desde a meia-noite. Sem eles, vale para o dia todo */
  ini?: number
  fim?: number
  cor: string
  feito?: boolean
  onde?: string
  mat?: string
  /** Começo e fim de verdade, quando o evento atravessa a meia-noite */
  de?: number
  ate?: number
  vai?: string
  tarefa?: Tarefa
}
export interface Fontes {
  T: Tarefa[]
  cad: Resumo | null
  marcados: Marcado[]
  treinos: Linha[]
}
export const CURTO = 30
const minutos = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3, 5)
const doDia = (t: number) => {
  const d = new Date(t)
  return d.getHours() * 60 + d.getMinutes()
}
const COR_TREINO: Record<string, string> = { a: 'var(--m0)', b: 'var(--m1)', c: 'var(--m6)', corrida: 'var(--m2)', outro: 'var(--m4)' }

/** Tudo que cai entre `de` e os n dias seguintes, com o que atravessa a meia-noite partido em dois */
export function eventos(de: Dia, n: number, { T, cad, marcados, treinos }: Fontes): Evento[] {
  const R: Evento[] = []
  const ate = somaDias(de, n - 1)
  const cabe = (d: Dia) => d >= de && d <= ate
  const mat = (id: string | undefined) => cad?.mats.find(m => m.id === id)
  for (const a of cad?.aulas ?? []) {
    const m = mat(a.mat)
    const e = { tipo: a.k, titulo: a.titulo || 'Sem título', cor: m ? `var(--m${m.cor})` : a.k === 'prova' ? 'var(--m7)' : 'var(--m4)', onde: a.onde, mat: m?.nome, vai: 'faculdade/agenda' } as const
    if (a.dia) {
      // Dia inteiro: o fim é a meia-noite do dia seguinte ao último
      const d0 = isoDe(new Date(a.ini + 6 * 36e5))
      const d1 = isoDe(new Date(Math.max(a.ini, a.fim - 36e5)))
      for (let d = d0 < de ? de : d0; d <= (d1 < d0 ? d0 : d1) && d <= ate; d = somaDias(d, 1)) R.push({ ...e, k: `${a.id}-${d}`, dia: d })
      continue
    }
    const fim = Math.max(a.fim, a.ini + 6e4)
    const d0 = isoDe(new Date(a.ini))
    const d1 = isoDe(new Date(fim - 1))
    for (let d = d0; d <= d1 && d <= ate; d = somaDias(d, 1))
      if (cabe(d)) R.push({ ...e, k: `${a.id}-${d}`, dia: d, ini: d === d0 ? doDia(a.ini) : 0, fim: d === d1 ? doDia(fim) || 1440 : 1440, de: a.ini, ate: fim })
  }
  // A prova que já veio do Google Agenda não aparece duas vezes
  const ja = new Set(R.map(e => `${e.dia}|${e.titulo.trim().toLowerCase()}`))
  for (const d of cad?.datas ?? [])
    if (cabe(d.data) && !ja.has(`${d.data}|${d.titulo.trim().toLowerCase()}`)) {
      const m = mat(d.mat)
      R.push({ k: d.id, tipo: d.tipo, titulo: d.titulo, dia: d.data, cor: d.tipo === 'prova' ? 'var(--m7)' : m ? `var(--m${m.cor})` : 'var(--m2)', mat: m?.nome, vai: d.mat ? 'faculdade/materia-' + d.mat : 'faculdade' })
    }
  for (const l of treinos) {
    const d = diaDe(l)
    if (!cabe(d) || estadoDe(l) === 'pulado') continue
    const t = tipoDe(l)
    R.push({ k: l.id, tipo: 'treino', titulo: NOME[t], onde: nomeCheio(t).slice(NOME[t].length + 2), dia: d, cor: COR_TREINO[t]!, feito: estadoDe(l) === 'feito', vai: 'treino' })
  }
  for (const m of marcados)
    if (cabe(m.data)) R.push({ k: m.id, tipo: 'atende', titulo: m.nome, dia: m.data, ...(m.hora && { ini: minutos(m.hora), fim: Math.min(1440, minutos(m.hora) + (m.min || 60)) }), cor: 'var(--m3)', onde: m.servicos, vai: 'atendimentos/' + m.id })
  for (const t of T)
    if (t.vence && cabe(t.vence)) {
      const m = mat(t.mat)
      R.push({ k: t.id, tipo: 'tarefa', titulo: t.titulo, dia: t.vence, ...(t.hora && { ini: minutos(t.hora), fim: Math.min(1440, minutos(t.hora) + CURTO) }), cor: m ? `var(--m${m.cor})` : 'var(--acento)', mat: m?.nome, feito: t.estado === 'feita', tarefa: t })
    }
  const peso: Record<Evento['tipo'], number> = { prova: 0, entrega: 1, aula: 2, outro: 3, treino: 4, atende: 5, tarefa: 6 }
  return R.sort((a, b) => diasEntre(b.dia, a.dia) || (a.ini ?? -1) - (b.ini ?? -1) || +!!a.feito - +!!b.feito || peso[a.tipo] - peso[b.tipo] || a.titulo.localeCompare(b.titulo, 'pt-BR'))
}

export interface Lugar {
  e: Evento
  /** Coluna e quantas colunas dividem aquele pedaço do dia */
  c: number
  n: number
}
/** Os que batem no horário ficam lado a lado. Um evento muito curto ocupa pelo menos meia hora no desenho */
export function ladoALado(L: Evento[]): Lugar[] {
  const R: Lugar[] = []
  let grupo: Lugar[] = []
  let livre: number[] = []
  let limite = -1
  const fecha = () => {
    for (const x of grupo) x.n = livre.length
    R.push(...grupo)
    grupo = []
    livre = []
  }
  const X = L.filter(e => e.ini !== undefined).sort((a, b) => a.ini! - b.ini! || b.fim! - a.fim!)
  for (const e of X) {
    if (e.ini! >= limite && grupo.length) fecha()
    const fim = Math.max(e.fim!, e.ini! + CURTO)
    let c = livre.findIndex(f => f <= e.ini!)
    if (c < 0) c = livre.push(0) - 1
    livre[c] = fim
    limite = Math.max(grupo.length ? limite : -1, fim)
    grupo.push({ e, c, n: 1 })
  }
  fecha()
  return R
}

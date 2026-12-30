import { diaDaSemana, isoDe, segunda, somaDias, somaMeses, type Dia } from '../../dados/datas'
import { reais } from '../../dados/dinheiro'
import type { Linha, Tarefa } from '../../dados/esquema'
import { quantos } from '../../motor/texto'
import { constancia, sequencia } from '../habitos/contas'
import type { Fonte } from '../metas/medidas'
import { emHoras, type Meta } from '../metas/medidas'
import { numeroDe, textoDe } from '../nucleo/modulo'

/* A semana vai de segunda a domingo. Tudo aqui é conta em cima do que os outros módulos guardaram. */
export interface Dados {
  hoje: Dia
  L: (base: string) => Linha[]
  tarefas: Tarefa[]
  habitos: Fonte['habitos']
  metas: Meta[]
  estudo?: Record<Dia, [number, number]>
  /** Dinheiro atrás do PIN não entra em lugar nenhum */
  semDinheiro: boolean
}
export interface Soma {
  tarefas: number
  treinos: number
  km: number
  foco: number
  cartoes: number
  praticas: number
  /** De 0 a 100; null sem hábito esperado */
  habitos: number | null
  entrou: number
  saiu: number
}
export const idSemana = (seg: Dia) => `sem-${seg.replaceAll('-', '')}`
/** A semana que faz sentido rever hoje: de sexta em diante, esta; antes disso, a que acabou */
export const semanaDaVez = (hoje: Dia) => ([5, 6, 0].includes(diaDaSemana(hoje)) ? segunda(hoje) : somaDias(segunda(hoje), -7))
/** No Hoje, o convite aparece no fim de semana e fica até terça */
export const convida = (hoje: Dia) => [6, 0, 1, 2].includes(diaDaSemana(hoje))

const entre = (d: unknown, de: Dia, ate: Dia) => typeof d === 'string' && d >= de && d <= ate
export const feitaNoDia = (t: Tarefa) => (t.estado === 'feita' && t.feitaEm ? isoDe(new Date(t.feitaEm - 4 * 36e5)) : '')
export function somar(x: Dados, de: Dia, ate: Dia): Soma {
  const conta = (b: string, n: (l: Linha) => number) => x.L(b).reduce((s, l) => (entre(l.v.data, de, ate) ? s + n(l) : s), 0)
  let cartoes = 0
  for (const d in x.estudo) if (entre(d, de, ate)) cartoes += x.estudo[d]![0]
  let fez = 0
  let devia = 0
  for (const h of x.habitos.H) {
    const c = constancia(h, x.habitos.R.get(h.id)!, x.habitos.G, de, ate, x.hoje)
    fez += c.fez
    devia += c.devia
  }
  return {
    tarefas: x.tarefas.filter(t => entre(feitaNoDia(t), de, ate)).length,
    treinos: conta('m-treinos', l => +(l.v.estado === 'feito')),
    km: Math.round(conta('m-corridas', l => numeroDe(l.v.km) ?? 0) * 100) / 100,
    foco: conta('m-focos', l => numeroDe(l.v.min) ?? 0),
    cartoes,
    praticas: conta('m-praticas', () => 1),
    habitos: devia ? Math.round((100 * fez) / devia) : null,
    entrou: x.semDinheiro ? 0 : conta('m-dinheiro', l => Math.max(0, numeroDe(l.v.valor) ?? 0)),
    saiu: x.semDinheiro ? 0 : conta('m-dinheiro', l => Math.max(0, -(numeroDe(l.v.valor) ?? 0))),
  }
}
export interface Medidor {
  k: keyof Soma
  nome: string
  fala: (n: number) => string
  /** No gráfico, o valor é dividido por isto, para a régua cair em número redondo */
  por?: number
  /** Só o número já dividido, para a régua */
  curto?: (n: number) => string
}
const n0 = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
export const MEDIDORES: Medidor[] = [
  { k: 'tarefas', nome: 'Tarefas feitas', fala: n => quantos(n, 'tarefa', 'tarefas'), curto: n0 },
  { k: 'cartoes', nome: 'Cartões revisados', fala: n => quantos(n, 'cartão', 'cartões'), curto: n0 },
  { k: 'foco', nome: 'Tempo de foco', fala: n => emHoras(n / 60), por: 60, curto: n => `${n0(n)} h` },
  { k: 'treinos', nome: 'Treinos', fala: n => quantos(n, 'treino', 'treinos'), curto: n0 },
  { k: 'km', nome: 'Corrida', fala: n => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} km`, curto: n0 },
  { k: 'habitos', nome: 'Hábitos cumpridos', fala: n => `${n0(n)}%` },
  { k: 'praticas', nome: 'Músicas praticadas', fala: n => quantos(n, 'música', 'músicas'), curto: n0 },
  { k: 'entrou', nome: 'Entrou', fala: reais, por: 100, curto: n => `R$ ${n0(n)}` },
  { k: 'saiu', nome: 'Gastos', fala: reais, por: 100, curto: n => `R$ ${n0(n)}` },
]

export interface Vitoria {
  k: string
  diz: string
  mais?: string
}
const lista = (L: string[]) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} e ${L.at(-1)}` : (L[0] ?? ''))
/** O que deu certo na semana, tirado dos registros */
export function vitorias(x: Dados, seg: Dia): Vitoria[] {
  const fim = somaDias(seg, 6)
  const s = somar(x, seg, fim)
  const V: Vitoria[] = []
  for (const m of x.metas) if (m.estado === 'feita' && entre(m.fechada, seg, fim)) V.push({ k: m.id, diz: `Meta concluída: ${m.nome}` })
  if (s.tarefas) {
    const T = x.tarefas.filter(t => entre(feitaNoDia(t), seg, fim)).sort((a, b) => b.feitaEm! - a.feitaEm!)
    V.push({ k: 'tarefas', diz: `${quantos(s.tarefas, 'tarefa feita', 'tarefas feitas')}`, mais: `${T.slice(0, 6).map(t => t.titulo).join(' · ')}${T.length > 6 ? ` · e mais ${T.length - 6}` : ''}` })
  }
  if (s.cartoes) V.push({ k: 'cartoes', diz: `${quantos(s.cartoes, 'cartão revisado', 'cartões revisados')} no Caderno` })
  if (s.foco) {
    const G = new Map<string, number>()
    for (const l of x.L('m-focos')) if (entre(l.v.data, seg, fim)) G.set(textoDe(l.v.sobre) || 'outros assuntos', (G.get(textoDe(l.v.sobre) || 'outros assuntos') ?? 0) + (numeroDe(l.v.min) ?? 0))
    const maior = [...G].sort((a, b) => b[1] - a[1])
    V.push({ k: 'foco', diz: `${emHoras(s.foco / 60)} de foco`, mais: maior.slice(0, 4).map(([n, v]) => `${n}: ${emHoras(v / 60)}`).join(' · ') })
  }
  if (s.treinos) V.push({ k: 'treinos', diz: quantos(s.treinos, 'treino feito', 'treinos feitos') })
  if (s.km) {
    const C = x.L('m-corridas').filter(l => numeroDe(l.v.km) && l.v.data)
    const maior = C.filter(l => entre(l.v.data, seg, fim)).sort((a, b) => numeroDe(b.v.km)! - numeroDe(a.v.km)!)[0]
    const antes = C.filter(l => (l.v.data as string) < seg)
    V.push({ k: 'km', diz: `${MEDIDORES.find(m => m.k === 'km')!.fala(s.km)} de corrida`, mais: maior && antes.length > 1 && antes.every(l => numeroDe(l.v.km)! < numeroDe(maior.v.km)!) ? `Sua corrida mais longa até hoje: ${MEDIDORES.find(m => m.k === 'km')!.fala(numeroDe(maior.v.km)!)}` : undefined })
  }
  if (s.praticas) {
    const nomes = new Map(x.L('m-musicas').map(l => [l.id, textoDe(l.v.titulo)]))
    const N = [...new Set(x.L('m-praticas').filter(l => entre(l.v.data, seg, fim)).map(l => nomes.get((l.v.musica as string[] | undefined)?.[0] ?? '') ?? ''))].filter(Boolean)
    V.push({ k: 'praticas', diz: `${quantos(s.praticas, 'música praticada', 'músicas praticadas')}`, mais: N.slice(0, 6).join(' · ') || undefined })
  }
  const inteiros = x.habitos.H.filter(h => {
    const c = constancia(h, x.habitos.R.get(h.id)!, x.habitos.G, seg, fim, x.hoje)
    return c.devia > 0 && c.fez >= c.devia
  })
  if (inteiros.length) {
    const q = inteiros.map(h => ({ h, q: sequencia(h, x.habitos.R.get(h.id)!, x.habitos.G, x.hoje) })).filter(y => y.q.agora > (y.q.un === 'dia' ? 7 : 1))
    V.push({ k: 'habitos', diz: `Semana completa em ${lista(inteiros.map(h => h.nome))}`, mais: q.map(y => `${y.h.nome}: ${y.q.agora} ${y.q.un === 'dia' ? 'dias seguidos' : 'semanas seguidas'}`).join(' · ') || undefined })
  }
  if (s.entrou > s.saiu) V.push({ k: 'dinheiro', diz: `Sobraram ${reais(s.entrou - s.saiu)}` })
  return V
}

export type Faixa = 'semanas' | 'semestre' | 'ano'
/** Os períodos de um gráfico, do mais velho ao mais novo */
export function faixas(f: Faixa, hoje: Dia): { de: Dia; ate: Dia; mes: boolean }[] {
  if (f === 'ano') {
    const m0 = hoje.slice(0, 7) + '-01'
    return Array.from({ length: 12 }, (_, i) => somaMeses(m0, i - 11)).map(de => ({ de, ate: somaDias(somaMeses(de, 1), -1), mes: true }))
  }
  const n = f === 'semanas' ? 8 : 26
  return Array.from({ length: n }, (_, i) => somaDias(segunda(hoje), -7 * (n - 1 - i))).map(de => ({ de, ate: somaDias(de, 6), mes: false }))
}

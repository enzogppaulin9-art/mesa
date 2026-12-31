import { diaDaSemana, diasEntre, segunda, somaDias, type Dia } from '../../dados/datas'
import type { Linha } from '../../dados/esquema'
import type { Mudanca } from '../../dados/gravar'
import { SEMANA } from '../../motor/repete'
import { novaLinhaDe, numeroDe, textoDe } from '../nucleo/modulo'

/* Um hábito é uma linha de m-habitos. Cada dia feito é uma linha de m-marcas; descanso planejado é um período em m-folgas.
   Hábito que "marca sozinho" lê o que os outros módulos e o Caderno já registraram: não se guarda nada em dobro. */
export type Auto = 'treino' | 'corrida' | 'foco' | 'musica' | 'caderno'
export interface Habito {
  id: string
  nome: string
  jeito: 'todo' | 'dias' | 'vezes'
  dias: number[]
  vezes: number
  /** 0 quando basta ter feito */
  quanto: number
  unid: string
  auto?: Auto
  ini: Dia
  meta?: string
  notas: string
}
export interface Folga {
  id: string
  de: Dia
  /** Sem fim é pausa */
  ate?: Dia
  habito?: string
  motivo: string
}
/** Quanto foi feito em cada dia */
export type Feitos = Map<Dia, number>

export const AUTOS: Record<Auto, { nome: string; diz: string; unid: string; bases: string[] }> = {
  treino: { nome: 'Treino', diz: 'cada treino feito', unid: '', bases: ['m-treinos'] },
  corrida: { nome: 'Corrida', diz: 'cada corrida registrada', unid: 'km', bases: ['m-corridas'] },
  foco: { nome: 'Foco', diz: 'os minutos de foco', unid: 'min', bases: ['m-focos'] },
  musica: { nome: 'Músicas', diz: 'cada música praticada', unid: '', bases: ['m-praticas'] },
  caderno: { nome: 'Caderno', diz: 'os cartões revisados', unid: 'cartões', bases: [] },
}
const um = (v: unknown) => (Array.isArray(v) ? (v[0] as string | undefined) : typeof v === 'string' && v ? v : undefined)
export const habito = (l: Linha): Habito => {
  const jeito = textoDe(l.v.jeito)
  const dias = (Array.isArray(l.v.dias) ? l.v.dias : []).map(d => +String(d).slice(1)).filter(d => d >= 0 && d <= 6)
  return {
    id: l.id,
    nome: textoDe(l.v.nome) || 'Sem nome',
    jeito: jeito === 'dias' && dias.length ? 'dias' : jeito === 'vezes' ? 'vezes' : 'todo',
    dias,
    vezes: Math.min(7, Math.max(1, Math.round(numeroDe(l.v.vezes) ?? 1))),
    quanto: Math.max(0, numeroDe(l.v.quanto) ?? 0),
    unid: textoDe(l.v.unid),
    auto: textoDe(l.v.auto) in AUTOS ? (textoDe(l.v.auto) as Auto) : undefined,
    ini: textoDe(l.v.ini) || new Date(l.criado).toISOString().slice(0, 10),
    meta: um(l.v.meta),
    notas: textoDe(l.v.notas),
  }
}
export const folga = (l: Linha): Folga => ({ id: l.id, de: textoDe(l.v.de), ate: textoDe(l.v.ate) || undefined, habito: um(l.v.habito), motivo: textoDe(l.v.motivo) })

export const quandoFalado = (h: Pick<Habito, 'jeito' | 'dias' | 'vezes'>) =>
  h.jeito === 'todo' || (h.jeito === 'dias' && h.dias.length === 7)
    ? 'todo dia'
    : h.jeito === 'vezes'
      ? `${h.vezes} ${h.vezes === 1 ? 'vez' : 'vezes'} por semana`
      : [1, 2, 3, 4, 5, 6, 0]
          .filter(d => h.dias.includes(d))
          .map(d => SEMANA[d]!.slice(0, 3))
          .join(', ')

const mais = (F: Feitos, d: string, n: number) => void (d && n > 0 && F.set(d, (F.get(d) ?? 0) + n))
/** O que cada hábito já tem feito, juntando as marcas à mão com o que vem de outros lugares */
export function feitosDe(H: Habito[], L: (base: string) => Linha[], estudo?: Record<Dia, [number, number]>): Map<string, Feitos> {
  const R = new Map(H.map(h => [h.id, new Map() as Feitos]))
  for (const l of L('m-marcas')) {
    const F = R.get(um(l.v.habito) ?? '')
    if (F) mais(F, textoDe(l.v.data), numeroDe(l.v.n) ?? 1)
  }
  for (const h of H) {
    const F = R.get(h.id)!
    const vem = (base: string, n: (l: Linha) => number) => L(base).forEach(l => mais(F, textoDe(l.v.data), n(l)))
    if (h.auto === 'treino') vem('m-treinos', l => +(l.v.estado === 'feito'))
    if (h.auto === 'corrida') vem('m-corridas', l => numeroDe(l.v.km) ?? 0)
    if (h.auto === 'foco') vem('m-focos', l => numeroDe(l.v.min) ?? 0)
    if (h.auto === 'musica') vem('m-praticas', () => 1)
    if (h.auto === 'caderno') for (const d in estudo) mais(F, d, estudo[d]![0])
  }
  return R
}
export const basesDosHabitos = (H: Habito[]) => ['m-marcas', 'm-folgas', ...H.flatMap(h => (h.auto ? AUTOS[h.auto].bases : []))]

export const bateu = (h: Habito, F: Feitos, d: Dia) => (F.get(d) ?? 0) >= (h.quanto || 1e-9)
export const descansa = (h: Pick<Habito, 'id'>, G: Folga[], d: Dia) => G.some(g => g.de && d >= g.de && (!g.ate || d <= g.ate) && (!g.habito || g.habito === h.id))
export const pausa = (h: Pick<Habito, 'id'>, G: Folga[]) => G.find(g => g.habito === h.id && g.de && !g.ate)
/** Dia em que o hábito é esperado. "Vezes por semana" vale para qualquer dia: quem cobra é a semana */
export const esperado = (h: Habito, G: Folga[], d: Dia) => d >= h.ini && (h.jeito !== 'dias' || h.dias.includes(diaDaSemana(d))) && !descansa(h, G, d)

/** A semana de um hábito por vezes. Descanso e dias antes do começo diminuem o alvo, para não cobrar o impossível */
export function semanaDe(h: Habito, F: Feitos, G: Folga[], seg: Dia): { fez: number; alvo: number } {
  let fez = 0
  let livres = 0
  for (let i = 0; i < 7; i++) {
    const d = somaDias(seg, i)
    if (bateu(h, F, d)) fez++, livres++
    else if (d >= h.ini && !descansa(h, G, d)) livres++
  }
  return { fez, alvo: Math.min(h.vezes, livres) }
}

const comeco = (h: Habito, F: Feitos) => {
  let d = h.ini
  for (const k of F.keys()) if (k < d) d = k
  return d
}
/** Sequência de agora e a melhor. O dia ou a semana de hoje ainda pode ser feito, então nunca quebra; descanso não conta nem quebra */
export function sequencia(h: Habito, F: Feitos, G: Folga[], hoje: Dia): { agora: number; melhor: number; un: 'dia' | 'semana' } {
  let agora = 0
  let melhor = 0
  const de = comeco(h, F)
  if (h.jeito === 'vezes') {
    for (let s = segunda(de); s <= hoje; s = somaDias(s, 7)) {
      const { fez, alvo } = semanaDe(h, F, G, s)
      if (fez && fez >= alvo) melhor = Math.max(melhor, ++agora)
      else if (alvo && somaDias(s, 6) < hoje) agora = 0
    }
    return { agora, melhor, un: 'semana' }
  }
  for (let d = de; d <= hoje; d = somaDias(d, 1)) {
    if (bateu(h, F, d)) melhor = Math.max(melhor, ++agora)
    else if (d !== hoje && esperado(h, G, d)) agora = 0
  }
  return { agora, melhor, un: 'dia' }
}
/** Quanto do esperado foi feito entre dois dias. Hoje só entra se já foi feito */
export function constancia(h: Habito, F: Feitos, G: Folga[], de: Dia, ate: Dia, hoje: Dia): { fez: number; devia: number } {
  let fez = 0
  let devia = 0
  const fim = ate < hoje ? ate : hoje
  const ini = de > h.ini ? de : h.ini
  if (h.jeito === 'vezes') {
    for (let s = segunda(ini); s <= fim; s = somaDias(s, 7)) {
      const x = semanaDe(h, F, G, s)
      const n = Math.min(x.fez, x.alvo)
      fez += n
      // Na semana de hoje, só cobra o que os dias que faltam já não permitem
      const restam = s <= hoje && hoje <= somaDias(s, 6) ? diasEntre(hoje, somaDias(s, 6)) + 1 : 0
      devia += restam ? Math.max(n, x.alvo - restam) : x.alvo
    }
    return { fez, devia }
  }
  for (let d = ini; d <= fim; d = somaDias(d, 1)) {
    if (bateu(h, F, d)) fez++, devia++
    else if (d !== hoje && esperado(h, G, d)) devia++
  }
  return { fez, devia }
}
/** Quantas vezes o hábito é esperado em um período inteiro, com o que ainda vem */
export function previsto(h: Habito, G: Folga[], de: Dia, ate: Dia): number {
  const ini = de > h.ini ? de : h.ini
  let n = 0
  for (let d = ini; d <= ate; d = somaDias(d, 1)) if (esperado(h, G, d)) n++
  return h.jeito === 'vezes' ? Math.round((n / 7) * h.vezes) : n
}
/** De 0 a 1, quanto dos hábitos do dia foi feito; null quando nenhum era esperado */
export function parteDoDia(H: Habito[], R: Map<string, Feitos>, G: Folga[], d: Dia): number | null {
  let devia = 0
  let fez = 0
  for (const h of H) {
    const F = R.get(h.id)!
    const sim = bateu(h, F, d)
    if (!sim && (h.jeito === 'vezes' || !esperado(h, G, d))) continue
    devia++
    fez += sim ? 1 : h.quanto ? Math.min(1, (F.get(d) ?? 0) / h.quanto) : 0
  }
  return devia ? fez / devia : null
}

/** Um id por hábito e dia: marcar nos dois aparelhos não vira duas marcas */
export const idMarca = (h: string, d: Dia) => `hb-${h}-${d.replaceAll('-', '')}`
/** Deixa o dia com `n` feitos à mão; 0 tira a marca */
export function marcar(h: Pick<Habito, 'id'>, d: Dia, n: number, M: Linha[]): Mudanca[] {
  const minhas = M.filter(l => l.v.data === d && um(l.v.habito) === h.id)
  const id = idMarca(h.id, d)
  const tira: Mudanca[] = minhas.filter(l => l.id !== id || n <= 0).map(l => ({ tabela: 'linhas', id: l.id, campos: { lixo: Date.now() } }))
  return n > 0 ? [...tira, novaLinhaDe('m-marcas', { data: d, habito: [h.id], n }, id)] : tira
}
export const aMao = (h: Pick<Habito, 'id'>, d: Dia, M: Linha[]) => M.filter(l => l.v.data === d && um(l.v.habito) === h.id).reduce((s, l) => s + (numeroDe(l.v.n) ?? 1), 0)

/** Os hábitos que contam hoje: os esperados, os já marcados e os de “x vezes por semana” que ainda não chegaram lá */
export const deHoje = (x: { H: Habito[]; G: Folga[]; R: Map<string, Feitos> }, hoje: Dia) =>
  x.H.filter(h => {
    const F = x.R.get(h.id)!
    if (bateu(h, F, hoje)) return true
    if (h.jeito !== 'vezes') return esperado(h, x.G, hoje)
    const s = semanaDe(h, F, x.G, segunda(hoje))
    return hoje >= h.ini && !descansa(h, x.G, hoje) && s.fez < s.alvo
  })

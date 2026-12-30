import { z } from 'zod'
import { dataDe, diasEntre, isoDe, montaDia, segunda, somaDias, somaMeses, type Dia } from '../../dados/datas'
import { reais } from '../../dados/dinheiro'
import type { Linha, Modulo, Tarefa } from '../../dados/esquema'
import { Data, type Motor, type Planilha } from '../../motor/base'
import { plano, quantos } from '../../motor/texto'
import { bateu, constancia, previsto, type Feitos, type Folga, type Habito } from '../habitos/contas'
import { numeroDe, textoDe } from '../nucleo/modulo'

/* Uma meta é uma linha de m-metas. O progresso nunca é digitado quando já existe em outro lugar:
   cada medida lê os registros de um módulo, do Caderno ou de qualquer planilha, dentro do período da meta. */
export type Medida = 'mao' | 'marcos' | 'km' | 'treinos' | 'foco' | 'cartoes' | 'musicas' | 'praticas' | 'sobra' | 'gasto' | 'habito' | 'planilha'
export type Alcance = 'ano' | 'trimestre' | 'mes' | 'semana' | 'livre'
const Cfg = z
  .object({
    /** Foco: matéria do Caderno ou assunto */
    mat: z.string(),
    sobre: z.string(),
    /** Treinos: só este tipo */
    tipo: z.string(),
    /** Músicas: deste nível para cima, em cada uma das duas escalas */
    nivel: z.string(),
    bh: z.string(),
    pronta: z.boolean(),
    pct: z.boolean(),
    habito: z.string(),
    cat: z.string(),
    /** Eu anoto: de onde parte */
    de: z.number(),
    base: z.string(),
    op: z.enum(['conta', 'parte', 'soma', 'media', 'max']),
    col: z.string(),
    data: z.string(),
    se: z.object({ col: z.string(), v: z.union([z.string(), z.boolean()]) }),
  })
  .partial()
export type Cfg = z.infer<typeof Cfg>
export interface Meta {
  id: string
  nome: string
  alcance: Alcance
  mae?: string
  ini: Dia
  fim: Dia
  repete: boolean
  medida: Medida
  cfg: Cfg
  alvo: number
  unid: string
  estado: 'ativa' | 'feita' | 'guardada'
  fechada?: Dia
  notas: string
}
export const NOME_MEDIDA: Record<Medida, string> = {
  mao: 'Eu anoto',
  marcos: 'Metas, tarefas e hábitos ligados',
  km: 'Km corridos',
  treinos: 'Treinos feitos',
  foco: 'Horas de foco',
  cartoes: 'Cartões revisados no Caderno',
  musicas: 'Músicas por nível',
  praticas: 'Músicas praticadas',
  sobra: 'Dinheiro que sobra',
  gasto: 'Limite de gasto',
  habito: 'Constância de um hábito',
  planilha: 'Uma planilha',
}
export const NOME_ALCANCE: Record<Alcance, string> = { semana: 'Semana', mes: 'Mês', trimestre: 'Trimestre', ano: 'Ano', livre: 'Outras datas' }
/** Do menor ao maior: uma meta só pode fazer parte de outra */
const NIVEL = ['bronze', 'prata', 'ouro', 'diamante']
const BH = ['bh1', 'bh2', 'bh3', 'bh4']
export const PARADA = 14

const primeiroDe = (v: unknown) => (Array.isArray(v) ? (v[0] as string | undefined) : typeof v === 'string' && v ? v : undefined)
export function periodo(a: Alcance, d: Dia): { ini: Dia; fim: Dia } {
  if (a === 'semana') return { ini: segunda(d), fim: somaDias(segunda(d), 6) }
  const [ano, mes] = [+d.slice(0, 4), +d.slice(5, 7)]
  const m0 = a === 'ano' ? 1 : a === 'trimestre' ? mes - ((mes - 1) % 3) : mes
  const ini = montaDia(ano, m0, 1)!
  return { ini, fim: somaDias(somaMeses(ini, a === 'ano' ? 12 : a === 'trimestre' ? 3 : 1), -1) }
}
export function meta(l: Linha): Meta {
  const alcance = (textoDe(l.v.alcance) || 'livre') as Alcance
  let cfg: Cfg = {}
  try {
    cfg = Cfg.catch({}).parse(JSON.parse(textoDe(l.v.detalhe) || '{}'))
  } catch {}
  const padrao = periodo(alcance === 'livre' ? 'ano' : alcance, isoDe(new Date(l.criado)))
  const ini = textoDe(l.v.ini) || padrao.ini
  const fim = textoDe(l.v.fim) || padrao.fim
  const medida = textoDe(l.v.medida)
  return {
    id: l.id,
    nome: textoDe(l.v.nome) || 'Sem nome',
    alcance,
    mae: primeiroDe(l.v.mae),
    ini,
    fim: fim < ini ? ini : fim,
    repete: l.v.repete === true && alcance !== 'livre',
    medida: medida in NOME_MEDIDA ? (medida as Medida) : 'mao',
    cfg,
    alvo: numeroDe(l.v.alvo) ?? 0,
    unid: textoDe(l.v.unid),
    estado: l.v.estado === 'feita' || l.v.estado === 'guardada' ? l.v.estado : 'ativa',
    fechada: textoDe(l.v.fechada) || undefined,
    notas: textoDe(l.v.notas),
  }
}
/** O período que está valendo. Meta que recomeça sozinha olha sempre para a semana ou o mês do dia */
export const janela = (m: Pick<Meta, 'alcance' | 'repete' | 'ini' | 'fim'>, dia: Dia): { ini: Dia; fim: Dia } => (m.repete ? periodo(m.alcance, dia) : { ini: m.ini, fim: m.fim })

export const BASE_DA: Partial<Record<Medida, [string, Modulo]>> = {
  km: ['m-corridas', 'treino'],
  treinos: ['m-treinos', 'treino'],
  foco: ['m-focos', 'foco'],
  musicas: ['m-musicas', 'musicas'],
  praticas: ['m-praticas', 'musicas'],
  sobra: ['m-dinheiro', 'dinheiro'],
  gasto: ['m-dinheiro', 'dinheiro'],
}
export const baseDe = (m: Meta) => (m.medida === 'planilha' ? m.cfg.base : BASE_DA[m.medida]?.[0])
/** Medida que soma registros com data: dá para saber o valor de qualquer período */
export const somada = (m: Pick<Meta, 'medida' | 'cfg'>) => !['mao', 'marcos', 'musicas'].includes(m.medida) && (m.medida !== 'planilha' || (!!m.cfg.data && (m.cfg.op === 'conta' || m.cfg.op === 'soma')))
/** Medida que é uma fotografia do momento: a história precisa ser guardada */
export const fotografada = (m: Pick<Meta, 'medida' | 'cfg'>) => m.medida === 'musicas' || (m.medida === 'planilha' && !somada(m))

export interface Fonte {
  hoje: Dia
  L: (base: string) => Linha[]
  M: (base: string) => { motor: Motor; p: Planilha } | null
  tarefas: Tarefa[]
  habitos: { H: Habito[]; G: Folga[]; R: Map<string, Feitos> }
  estudo?: Record<Dia, [number, number]>
  /** true quando a planilha está atrás do PIN */
  trancada: (base: string) => boolean
}
export interface Andamento {
  valor: number
  alvo: number
  /** De 0 a 1 ou mais. No limite de gasto, quanto do limite já foi */
  pct: number
  /** Valor em cada dia em que mudou, para o gráfico */
  serie: [Dia, number][]
  /** Último dia em que andou */
  andou?: Dia
  ini: Dia
  fim: Dia
  erro?: string
  trancada?: boolean
}

function registros(m: Meta, F: Fonte): [Dia, number][] {
  const { cfg } = m
  const de = (n: (l: Linha) => number | undefined) =>
    F.L(baseDe(m)!).flatMap((l): [Dia, number][] => {
      const d = textoDe(l.v.data)
      const v = n(l)
      return d && v ? [[d, v]] : []
    })
  switch (m.medida) {
    case 'km':
      return de(l => numeroDe(l.v.km))
    case 'treinos':
      return de(l => (l.v.estado === 'feito' && (!cfg.tipo || l.v.tipo === cfg.tipo) ? 1 : 0))
    case 'foco':
      return de(l => (cfg.mat ? l.v.mat === cfg.mat : !cfg.sobre || plano(textoDe(l.v.sobre)) === plano(cfg.sobre)) ? (numeroDe(l.v.min) ?? 0) / 60 : 0)
    case 'cartoes':
      return Object.entries(F.estudo ?? {}).map(([d, [n]]): [Dia, number] => [d, n])
    case 'praticas':
      return de(() => 1)
    case 'sobra':
      return de(l => (numeroDe(l.v.valor) ?? 0) / 100)
    case 'gasto':
      return de(l => ((numeroDe(l.v.valor) ?? 0) < 0 && (!cfg.cat || l.v.categoria === cfg.cat) ? -numeroDe(l.v.valor)! / 100 : 0))
    case 'planilha':
      return daPlanilha(m, F).flatMap(([d, v]) => (d ? [[d, v] as [Dia, number]] : []))
    default:
      return []
  }
}
/** Cada linha que serve, com o dia (quando há coluna de data) e o número */
function daPlanilha(m: Meta, F: Fonte): [Dia | undefined, number][] {
  const { cfg } = m
  const a = cfg.base ? F.M(cfg.base) : null
  if (!a) return []
  const { motor, p } = a
  const tem = (id?: string) => !!id && p.base.colunas.some(c => c.id === id)
  return p.linhas.flatMap((l, i): [Dia | undefined, number][] => {
    if (cfg.se && tem(cfg.se.col)) {
      const x = l.v[cfg.se.col]
      if (Array.isArray(x) ? !x.includes(String(cfg.se.v)) : typeof cfg.se.v === 'boolean' ? (x === true) !== cfg.se.v : x !== cfg.se.v) return []
    }
    const d = tem(cfg.data) ? motor.valor(p.id, i, cfg.data!) : undefined
    const dia = d instanceof Data ? d.iso : undefined
    if (cfg.op === 'conta' || cfg.op === 'parte' || !tem(cfg.col)) return [[dia, 1]]
    const v = motor.valor(p.id, i, cfg.col!)
    return typeof v === 'number' ? [[dia, v]] : []
  })
}
/** O valor de agora das medidas que são fotografia */
function foto(m: Meta, F: Fonte): number {
  if (m.medida === 'musicas') {
    const { nivel, bh, pronta, pct } = m.cfg
    const L = F.L('m-musicas').filter(l => l.v.titulo)
    const sim = (x: unknown, E: string[], min?: string) => !min || E.indexOf(String(x)) >= E.indexOf(min)
    const n = L.filter(l => sim(l.v.nivel, NIVEL, nivel) && sim(l.v.bh, BH, bh) && (!pronta || (l.v.solo === 'pronto' && l.v.ouvido === 'pronto'))).length
    return pct ? (L.length ? Math.round((1000 * n) / L.length) / 10 : 0) : n
  }
  const V = daPlanilha(m, F).map(x => x[1])
  const op = m.cfg.op
  if (op === 'parte') {
    const n = F.M(m.cfg.base!)?.p.linhas.length ?? 0
    return n ? Math.round((1000 * V.length) / n) / 10 : 0
  }
  if (!V.length) return 0
  return op === 'media' ? V.reduce((s, v) => s + v, 0) / V.length : op === 'max' ? Math.max(...V) : V.reduce((s, v) => s + v, 0)
}

const arruma = (n: number) => Math.round(n * 1000) / 1000
/** Os registros de um período viram uma linha que só soma */
function somar(R: [Dia, number][], ini: Dia, ate: Dia): [Dia, number][] {
  const dias = new Map<Dia, number>()
  for (const [d, v] of R) if (d >= ini && d <= ate) dias.set(d, (dias.get(d) ?? 0) + v)
  let s = 0
  return [...dias].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([d, v]): [Dia, number] => [d, arruma((s += v))])
}

/** O que está ligado a uma meta */
export const filhas = (m: Pick<Meta, 'id'>, T: Meta[]) => T.filter(x => x.mae === m.id && x.id !== m.id && x.estado !== 'guardada')
export const tarefasDe = (m: Pick<Meta, 'id'>, F: Pick<Fonte, 'tarefas'>) => F.tarefas.filter(t => t.meta === m.id && !t.lixo)

export function andamento(m: Meta, T: Meta[], F: Fonte, quando: Dia = F.hoje, pilha: string[] = []): Andamento {
  const { ini, fim } = janela(m, quando)
  const ate = fim < F.hoje ? fim : F.hoje
  const pronto = (valor: number, serie: [Dia, number][] = [], alvo = m.alvo, extra: Partial<Andamento> = {}): Andamento => {
    const p0 = m.medida === 'mao' ? (m.cfg.de ?? 0) : 0
    const pct = alvo === p0 ? (valor >= alvo && alvo !== 0 ? 1 : 0) : (valor - p0) / (alvo - p0)
    return { valor: arruma(valor), alvo, pct: Math.max(0, pct), serie, andou: serie.at(-1)?.[0], ini, fim, ...extra }
  }
  const base = baseDe(m)
  if (base && F.trancada(base)) return pronto(0, [], m.alvo, { trancada: true })
  const guardado = () =>
    F.L('m-progresso')
      .filter(l => primeiroDe(l.v.meta) === m.id && textoDe(l.v.data) >= ini && textoDe(l.v.data) <= ate && numeroDe(l.v.valor) !== undefined)
      .sort((a, b) => ((a.v.data as string) < (b.v.data as string) ? -1 : a.v.data === b.v.data ? a.mod - b.mod : 1))
      .map((l): [Dia, number] => [l.v.data as string, l.v.valor as number])

  if (m.medida === 'mao') {
    const S = guardado()
    return pronto(S.at(-1)?.[1] ?? m.cfg.de ?? 0, S)
  }
  if (m.medida === 'marcos') {
    const P: { pct: number; andou?: Dia }[] = []
    if (!pilha.includes(m.id))
      for (const f of filhas(m, T)) {
        const a = andamento(f, T, F, quando, [...pilha, m.id])
        if (a.trancada) continue
        // Um limite só está cumprido quando o período acaba; até lá, conta o tempo que ele resistiu
        const pct = f.estado === 'feita' ? 1 : f.medida === 'gasto' ? (a.pct > 1 ? 0 : a.fim < F.hoje ? 1 : (diasEntre(a.ini, F.hoje) + 1) / (diasEntre(a.ini, a.fim) + 1)) : a.pct
        P.push({ pct, andou: f.fechada && (!a.andou || f.fechada > a.andou) ? f.fechada : a.andou })
      }
    for (const t of tarefasDe(m, F)) if (!t.repete) P.push({ pct: t.estado === 'feita' ? 1 : 0, andou: t.feitaEm ? isoDe(new Date(t.feitaEm)) : undefined })
    for (const h of F.habitos.H)
      if (h.meta === m.id) {
        const c = constancia(h, F.habitos.R.get(h.id)!, F.habitos.G, ini, ate, F.hoje)
        P.push({ pct: c.devia ? c.fez / c.devia : 0, andou: [...F.habitos.R.get(h.id)!.keys()].sort().at(-1) })
      }
    const andou = P.map(x => x.andou ?? '').sort().at(-1) || undefined
    const pct = P.length ? P.reduce((s, x) => s + Math.min(1, x.pct), 0) / P.length : 0
    return { valor: P.filter(x => x.pct >= 1).length, alvo: P.length, pct, serie: [], andou, ini, fim, ...(!P.length && { erro: 'Ligue metas menores, tarefas ou hábitos para esta meta andar.' }) }
  }
  if (m.medida === 'habito') {
    const h = F.habitos.H.find(h => h.id === m.cfg.habito)
    if (!h) return pronto(0, [], m.alvo, { erro: 'O hábito desta meta foi excluído. Escolha outra medida.' })
    const R = F.habitos.R.get(h.id)!
    const S = somar([...R.keys()].filter(d => bateu(h, R, d)).map(d => [d, 1]), ini, ate)
    return pronto(S.at(-1)?.[1] ?? 0, S, Math.max(1, Math.ceil(((m.alvo || 100) / 100) * previsto(h, F.habitos.G, ini, fim) - 1e-9)))
  }
  if (m.medida === 'planilha' && (!m.cfg.base || !F.M(m.cfg.base))) return pronto(0, [], m.alvo, { erro: 'A planilha desta meta foi excluída. Escolha outra medida.' })
  if (somada(m)) {
    const S = somar(registros(m, F), ini, ate)
    return pronto(S.at(-1)?.[1] ?? 0, S)
  }
  // Fotografia: o valor é o de agora, e a história é o que foi guardado
  const S = guardado()
  const v = arruma(foto(m, F))
  if (S.at(-1)?.[1] !== v && fim >= F.hoje && ini <= F.hoje) S.push([F.hoje, v])
  // A primeira foto é só o ponto de partida: não quer dizer que andou
  return pronto(fim < F.hoje && S.length ? S.at(-1)![1] : v, S, m.alvo, { andou: S.length > 1 ? S.at(-1)![0] : undefined })
}

export type Fase = 'batida' | 'estourou' | 'feita' | 'guardada' | 'futura' | 'chegou' | 'passou' | 'parada' | 'ativa'
export const diasParada = (a: Andamento, m: Meta, hoje: Dia, criada: Dia = m.ini) => diasEntre([a.andou ?? '', a.ini, criada].sort().at(-1)!, hoje)
export function fase(m: Meta, a: Andamento, hoje: Dia, criada?: Dia): Fase {
  if (m.estado !== 'ativa') return m.estado
  if (a.ini > hoje) return 'futura'
  // Limite de gasto é o contrário: só se sabe que deu certo quando o prazo acaba
  if (m.medida === 'gasto') return a.fim < hoje ? (a.pct > 1 ? 'passou' : 'chegou') : a.pct > 1 ? 'estourou' : 'ativa'
  // A que recomeça sozinha não se conclui: já fez a parte dela neste período
  if (a.pct >= 1) return m.repete ? 'batida' : 'chegou'
  if (a.fim < hoje) return 'passou'
  if (diasParada(a, m, hoje, criada) > PARADA) return 'parada'
  return 'ativa'
}

const n1 = (n: number, casas = 1) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas })
export const emHoras = (h: number) => {
  const min = Math.round(h * 60)
  return min < 60 ? `${min} min` : min % 60 && h < 10 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${n1(Math.round(h * 10) / 10)} h`
}
/** Um valor com a unidade da meta */
export function falar(m: Pick<Meta, 'medida' | 'cfg' | 'unid'>, n: number): string {
  if (m.medida === 'sobra' || m.medida === 'gasto') return reais(Math.round(n * 100))
  if (m.medida === 'foco') return emHoras(n)
  if (m.medida === 'km') return `${n1(n, 2)} km`
  if ((m.medida === 'musicas' && m.cfg.pct) || (m.medida === 'planilha' && m.cfg.op === 'parte')) return `${n1(n)}%`
  if (m.medida === 'treinos') return quantos(n, 'treino', 'treinos')
  if (m.medida === 'cartoes') return quantos(n, 'cartão', 'cartões')
  if (m.medida === 'musicas') return quantos(n, 'música', 'músicas')
  if (m.medida === 'praticas') return quantos(n, 'prática', 'práticas')
  if (m.medida === 'habito') return quantos(n, 'dia', 'dias')
  return `${n1(n, 2)}${m.unid ? ' ' + m.unid : ''}`
}
export const resumo = (m: Meta, a: Andamento): string => {
  if (a.erro) return a.erro
  if (m.medida === 'marcos') return `${a.valor} de ${quantos(a.alvo, 'parte pronta', 'partes prontas')}`
  const v = falar(m, a.valor)
  const alvo = falar(m, a.alvo)
  const fala = (x: string) => x.replace(/ [^\d]+$/, '')
  // "12 de 100 km" em vez de "12 km de 100 km"
  const curto = fala(v)
  return `${v.slice(curto.length) === alvo.slice(fala(alvo).length) ? curto : v} de ${alvo}`
}
const INTEIRAS: Medida[] = ['treinos', 'cartoes', 'musicas', 'praticas', 'habito']
/** O que falta e quanto isso dá por semana ou por dia */
export function ritmo(m: Meta, a: Andamento, hoje: Dia): { diz: string; atras: boolean } | null {
  if (a.erro || a.trancada || m.estado !== 'ativa' || a.ini > hoje || a.fim < hoje || m.medida === 'marcos') return null
  const restam = diasEntre(hoje, a.fim) + 1
  const total = diasEntre(a.ini, a.fim) + 1
  const prazo = restam === 1 ? 'hoje é o último dia' : `em ${restam} dias`
  if (m.medida === 'gasto') {
    const sobra = a.alvo - a.valor
    if (sobra < 0) return { diz: `Passou ${falar(m, -sobra)} do limite.`, atras: true }
    return { diz: restam === 1 ? `Restam ${falar(m, sobra)}, e hoje é o último dia.` : `Restam ${falar(m, sobra)}, uns ${falar(m, Math.floor(sobra / restam))} por dia até o fim.`, atras: a.pct > (total - restam + 1) / total + 0.1 }
  }
  if (a.pct >= 1) return null
  const falta = Math.abs(a.alvo - a.valor)
  const cada = falta / (restam >= 14 ? restam / 7 : restam)
  const inteira = INTEIRAS.includes(m.medida) && !m.cfg.pct
  const por = inteira ? Math.ceil(cada - 1e-9) : cada >= 10 ? Math.ceil(cada) : Math.ceil(cada * 10) / 10
  const andar = `Faltam ${falar(m, falta)} ${restam === 1 ? 'e ' : ''}${prazo}`.replace(/^Faltam (1 |R\$ 1,00)/, 'Falta $1')
  const p0 = m.medida === 'mao' ? (m.cfg.de ?? 0) : 0
  const deviaEstar = p0 + (a.alvo - p0) * ((total - restam) / total)
  const atras = a.alvo >= p0 ? a.valor < deviaEstar : a.valor > deviaEstar
  return { diz: restam === 1 || por >= falta || (m.medida === 'planilha' && m.cfg.op === 'media') ? `${andar}.` : `${andar}, uns ${falar(m, por)} por ${restam >= 14 ? 'semana' : 'dia'}.`, atras }
}

/** Reparte uma meta em períodos menores, do tamanho que falta */
export function repartir(m: Meta, em: 'trimestre' | 'mes' | 'semana', a: Andamento, hoje: Dia): { nome: string; ini: Dia; fim: Dia; alvo: number }[] {
  const de = a.ini > hoje ? a.ini : hoje
  const P: { ini: Dia; fim: Dia }[] = []
  for (let d = de; d <= a.fim && P.length < 12; d = somaDias(P.at(-1)!.fim, 1)) {
    const p = periodo(em, d)
    P.push({ ini: p.ini < a.ini ? a.ini : p.ini, fim: p.fim > a.fim ? a.fim : p.fim })
  }
  const falta = Math.max(0, a.alvo - a.valor)
  const inteira = INTEIRAS.includes(m.medida)
  const casa = (n: number) => (inteira || falta >= 10 * P.length ? Math.ceil(n - 1e-9) : Math.ceil(n * 10 - 1e-9) / 10)
  const mes = (d: Dia, x: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', x).format(dataDe(d))
  return P.map(p => ({
    nome: `${m.nome}, ${em === 'mes' ? mes(p.ini, { month: 'long' }) : em === 'trimestre' ? `${Math.ceil(+p.ini.slice(5, 7) / 3)}º trimestre` : `semana de ${p.ini.slice(8)}/${p.ini.slice(5, 7)}`}`.slice(0, 200),
    ...p,
    alvo: casa(falta / P.length),
  }))
}

const numeroDo = (s: string, mil?: string) => parseFloat(s.replace(/\.(?=\d{3})/g, '').replace(',', '.')) * (mil ? 1000 : 1)
/** Lê o nome da meta e adianta o que der: medida, alvo e período */
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export function palpite(nome: string, mats: { id: string; nome: string }[] = [], hoje?: Dia): Partial<Pick<Meta, 'medida' | 'cfg' | 'alvo' | 'unid' | 'alcance' | 'repete' | 'ini' | 'fim'>> {
  const t = plano(nome).replace(/\s+/g, ' ')
  const r: ReturnType<typeof palpite> = {}
  const q = /\b(ano|semestre|trimestre|mes|semana)\b/.exec(t)?.[1]
  if (q && q !== 'semestre') r.alcance = q as Alcance
  if (/\b(por|toda|todo|cada|ao) (ano|trimestre|mes|semana)\b/.test(t)) r.repete = true
  if (!r.alcance) {
    const ano = /\b(20\d\d)\b/.exec(t)?.[1]
    const mes = MESES.findIndex(m => new RegExp(`\\b${m}\\b`).test(t))
    if (mes >= 0 || ano) r.alcance = mes >= 0 ? 'mes' : 'ano'
    if (hoje && r.alcance) {
      // Mês sem ano é o próximo que vem, ou o de agora
      const mm = String(mes + 1).padStart(2, '0')
      const d = mes < 0 ? `${ano}-01-01` : `${ano ?? +hoje.slice(0, 4) + (mm < hoje.slice(5, 7) ? 1 : 0)}-${mm}-01`
      const w = periodo(r.alcance, d)
      if (w.ini !== periodo(r.alcance, hoje).ini && w.fim >= hoje) Object.assign(r, w)
    }
  }
  const N = String.raw`(\d[\d.]*(?:,\d+)?)\s*(mil)?`
  const acha = (re: RegExp) => {
    const m = re.exec(t)
    return m ? numeroDo(m[1]!, m[2]) : undefined
  }
  const dinheiro = acha(new RegExp(String.raw`r\$\s*${N}`)) ?? acha(new RegExp(String.raw`${N}\s*(?:reais|de reais)\b`))
  const bh = /\bbh ?([1-4])\b/.exec(t)?.[1]
  const nivel = /\b(bronze|prata|ouro|diamante)\b/.exec(t)?.[1]
  const km = acha(new RegExp(String.raw`${N}\s*(?:km|quilometros?)\b`))
  const h = acha(new RegExp(String.raw`${N}\s*(?:h|horas?)\b`))
  if (km) return { ...r, medida: 'km', alvo: km }
  if (/\b(musicas?|repertorio)\b/.test(t) || bh || nivel) {
    const pct = acha(new RegExp(String.raw`${N}\s*%`))
    const alvo = pct ?? acha(new RegExp(String.raw`${N}\s*musicas?`)) ?? acha(new RegExp(String.raw`\b(?:ter|deixar|levar|chegar a|tocar|aprender)\s+${N}\b`))
    if (/\b(praticar|treinar|ensaiar)\b/.test(t) && !bh && !nivel) return { ...r, medida: 'praticas', ...(alvo && { alvo }) }
    return { ...r, medida: 'musicas', repete: false, cfg: { ...(nivel && { nivel }), ...(bh && { bh: 'bh' + bh }), ...(pct && { pct: true }) }, ...(alvo && { alvo }) }
  }
  if (dinheiro !== undefined || /\b(juntar|guardar|economizar|poupar)\b/.test(t)) {
    const limite = /\b(gastar|gasto|no maximo|limite|ate)\b/.test(t) && !/\b(juntar|guardar|economizar|poupar)\b/.test(t)
    return { ...r, medida: limite ? 'gasto' : 'sobra', ...(dinheiro && { alvo: dinheiro }) }
  }
  const cartoes = acha(new RegExp(String.raw`${N}\s*(?:cartoes|cartao|flashcards?|cards?)\b`))
  if (cartoes) return { ...r, medida: 'cartoes', alvo: cartoes }
  if (h && /\b(estudar|estudo|foco|focar|horas?|h)\b/.test(t)) {
    const m = mats.find(m => plano(m.nome).length > 2 && t.includes(plano(m.nome)))
    return { ...r, medida: 'foco', alvo: h, cfg: m ? { mat: m.id, sobre: m.nome } : {} }
  }
  const treinos = acha(new RegExp(String.raw`${N}\s*(?:treinos?|vezes)\b`))
  if (/\b(treinar|treinos?|academia|calistenia)\b/.test(t)) return { ...r, medida: 'treinos', ...(treinos && { alvo: treinos }) }
  const livre = new RegExp(String.raw`(?:^|[^\d/])${N}\s+([a-z]{3,20})`).exec(t)
  if (livre && !/^(de|ate|dias?|mil)$/.test(livre[3]!) && !/^20\d\d$/.test(livre[1]!)) {
    const palavra = nome.split(/\s+/).find(p => plano(p).replace(/[^a-z]/g, '') === livre[3])
    return { ...r, medida: 'mao', alvo: numeroDo(livre[1]!, livre[2]), unid: palavra?.replace(/[.,;!?]+$/, '') ?? livre[3]! }
  }
  return r
}

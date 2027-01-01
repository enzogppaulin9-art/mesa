import { diaDaSemana, hojeISO, montaDia, somaDias, somaMeses, type Dia } from '../dados/datas'
import { centavosDe } from '../dados/dinheiro'
import type { Repete } from '../dados/esquema'
import { primeira } from './repete'
import { plano } from './texto'

/* Lê uma frase como "entregar relatório sexta 14h" ou "almoço 32,50 pix" e dá um palpite.
   É só regra, sem internet e sem inteligência artificial; quem decide é a pessoa, na tela de captura. */
export type TipoCaptura = 'tarefa' | 'despesa' | 'nota' | 'ideia' | 'corrida'
export interface Palpite {
  tipo: TipoCaptura
  titulo: string
  vence?: Dia
  hora?: string
  repete?: Repete
  mat?: string
  centavos?: number
  recebido?: boolean
  forma?: 'Pix' | 'Cartão' | 'Dinheiro'
  dia?: Dia
  /** Corrida: distância e minutos */
  km?: number
  min?: number
}

const DS = 'domingo|segunda|terca|quarta|quinta|sexta|sabado'
const DIAS = DS.split('|')
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
// Palavras que terminam como verbo e não são
const NAO_VERBO = /^(uber|hamburguer|super|poster|banner|computador|lugar|celular|jantar|mar|par|bar|lar|ar|mulher|colher|poder|prazer|dever|carater|pilar|hangar|radar|altar|familiar|particular|popular|escolar|militar|\p{L}*(?<!reg|calc|circ|estip|sim|man|artic|form|acum|p)ular)$/u

export function entende(texto: string, agora = new Date(), mats: { id: string; nome: string }[] = []): Palpite {
  const T = texto.normalize('NFC').replace(/\s+/g, ' ').trim()
  const P = plano(T)
  const hoje = hojeISO(agora.getTime())
  const fora: [number, number][] = []
  const livre = (a: number, b: number) => !fora.some(([x, y]) => a < y && b > x)
  // Acha o primeiro trecho que serve e o tira do título
  const pega = <R>(re: RegExp, f: (m: RegExpExecArray) => R | null | undefined | false): R | undefined => {
    for (const m of P.matchAll(new RegExp(re.source, 'gu'))) {
      if (!livre(m.index, m.index + m[0].length)) continue
      const r = f(m)
      if (r !== null && r !== undefined && r !== false) {
        fora.push([m.index, m.index + m[0].length])
        return r
      }
    }
  }

  const c = corrida(P, hoje)
  if (c) return c
  let tipo: TipoCaptura | undefined = pega(/^(tarefa|ideia|nota|despesa)\s*:/, m => m[1] as TipoCaptura)
  const palavra1 = /^[^\p{L}]*(\p{L}+)/u.exec(P)?.[1] ?? ''
  const verbo = palavra1.length > 3 && /(ar|er|ir)$/.test(palavra1) && !NAO_VERBO.test(palavra1)

  const o: Palpite = { tipo: 'nota', titulo: '' }

  // ---- dinheiro ----
  if (!tipo || tipo === 'despesa') {
    const V = '(\\d[\\d.]*(?:,\\d{1,2})?)'
    const forma = pega(/\b(?:(?:no|em|de|com|via|por) )?(?:o )?(pix|cartao(?: de (?:credito|debito))?|credito|debito|dinheiro)\b/, m =>
      m[1] === 'pix' ? 'Pix' : m[1] === 'dinheiro' ? 'Dinheiro' : 'Cartão',
    )
    const deu = /\b(gastei|paguei|comprei|gasto)\b/.test(P)
    const veio = /\b(recebi|ganhei|recebimento|salario)\b/.test(P)
    const c =
      pega(new RegExp(`(?:(?:de|por|deu) )?r\\$ ?${V}`), m => centavosDe(m[1]!)) ??
      pega(new RegExp(`(?:(?:de|por|deu) )?\\b${V} (?:reais|real|conto|pila)\\b`), m => centavosDe(m[1]!)) ??
      pega(/(?:(?:de|por|deu) )?\b(\d[\d.]*,\d{2})\b/, m => centavosDe(m[1]!)) ??
      (forma || deu || veio || tipo ? pega(new RegExp(`(?:(?:de|por|deu) )?(?<![\\d/:])\\b${V}(?![\\d/:h]| ?horas?| ?min| de [a-z])`), m => centavosDe(m[1]!)) : undefined)
    if (c !== undefined && (tipo || !verbo)) {
      tipo = 'despesa'
      o.centavos = c
      if (forma) o.forma = forma
      if (veio) o.recebido = true
      pega(/\b(gastei|paguei|comprei|recebi|ganhei)\b(?: (?:no|na|em|com|de|do|da|um|uma|o|a)\b)?/, () => true)
    } else fora.length = tipo ? 1 : 0
  }
  const passado = tipo === 'despesa'

  // ---- repetição ----
  if (tipo !== 'despesa' && tipo !== 'ideia' && tipo !== 'nota') {
    const lista = (s: string): Repete => ({ t: 'semana', d: [...new Set([...s.matchAll(new RegExp(DS, 'g'))].map(m => DIAS.indexOf(m[0])))] })
    o.repete =
      pega(/\btodo dia (\d{1,2})\b(?![/:h])/, m => (+m[1]! >= 1 && +m[1]! <= 31 ? ({ t: 'mes', d: +m[1]! } as Repete) : null)) ??
      pega(/\b(?:(?:em |nos )?(?:todos os )?dias uteis|de segunda a sexta)\b/, () => ({ t: 'util' }) as Repete) ??
      pega(new RegExp(`\\btod[ao]s?(?: as| os)? ((?:${DS})s?(?:-feiras?)?(?:(?:, ?| e )(?:${DS})s?(?:-feiras?)?)*)\\b`), m => lista(m[1]!)) ??
      pega(/\b(?:todos? (?:os )?dias?|diariamente|toda (?:manha|noite|tarde))\b/, () => ({ t: 'dia' }) as Repete) ??
      pega(/\b(?:toda semana|semanalmente)\b/, () => ({ t: 'semana', d: [diaDaSemana(hoje)] }) as Repete) ??
      pega(/\b(?:todo mes|mensalmente)\b/, () => ({ t: 'mes', d: +hoje.slice(8) }) as Repete)
  }

  // ---- dia ----
  const ano = +hoje.slice(0, 4)
  const mes = +hoje.slice(5, 7)
  // Sem ano, uma tarefa fala do próximo; uma despesa, do último
  const ajusta = (d: number, m: number, a?: number) => {
    if (a) return montaDia(a < 100 ? 2000 + a : a, m, d)
    const x = montaDia(ano, m, d)
    if (!x) return montaDia(ano + 1, m, d)
    return passado ? (x > hoje ? montaDia(ano - 1, m, d) : x) : x < hoje ? montaDia(ano + 1, m, d) : x
  }
  const PRE = '(?:(?:ate|para|pra|pro|no|na|em|nesta|neste|nessa|nesse|esta|este|essa|esse|de|proxim[ao]) (?:o |a )?(?:proxim[ao] )?)'
  const d =
    pega(new RegExp(`\\b${PRE}?depois de amanha\\b`), () => somaDias(hoje, 2)) ??
    pega(new RegExp(`\\b${PRE}?amanha\\b`), () => somaDias(hoje, 1)) ??
    pega(new RegExp(`\\b${PRE}?hoje\\b`), () => hoje) ??
    (passado ? (pega(/\bde? ?anteontem\b/, () => somaDias(hoje, -2)) ?? pega(/\b(?:de )?ontem\b/, () => somaDias(hoje, -1))) : undefined) ??
    pega(new RegExp(`\\b${PRE}?(?:dia )?(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?\\b`), m => ajusta(+m[1]!, +m[2]!, m[3] ? +m[3] : undefined)) ??
    pega(new RegExp(`\\b${PRE}?(?:dia )?(\\d{1,2})o? de (${MESES.join('|')})(?: de (\\d{4}))?\\b`), m => ajusta(+m[1]!, MESES.indexOf(m[2]!) + 1, m[3] ? +m[3] : undefined)) ??
    pega(new RegExp(`\\b${PRE}?dia (\\d{1,2})\\b(?![/:h])`), m => {
      const no = (n: number) => montaDia(ano + Math.floor((mes - 1 + n) / 12), ((mes + 11 + n) % 12) + 1, +m[1]!)
      const x = no(0)
      if (passado) return x && x <= hoje ? x : no(-1)
      return x && x >= hoje ? x : (no(1) ?? no(2))
    }) ??
    (passado
      ? undefined
      : (pega(/\b(?:daqui a|em) (\d{1,3}) dias?\b/, m => somaDias(hoje, +m[1]!)) ??
        pega(/\b(?:daqui a|em) (\d{1,2}|uma?|duas) semanas?\b/, m => somaDias(hoje, 7 * (m[1] === 'duas' ? 2 : +m[1]! || 1))) ??
        pega(/\b(?:na |para |pra )?(?:semana que vem|proxima semana)\b/, () => segundaQueVem(hoje)) ??
        pega(/\b(?:no |para o |pro )?(?:mes que vem|proximo mes)\b/, () => somaMeses(hoje, 1)) ??
        pega(/\b(?:no |ate o |neste |nesse )?(?:fim de semana|final de semana|fds)\b/, () => primeira({ t: 'semana', d: [6] }, hoje)) ??
        // "segunda" e "quarta" também são ordem ("segunda via"): só valem como dia com preposição, "-feira", no fim ou antes da hora
        pega(new RegExp(`\\b(${PRE})?(${DS})(-feira| feira)?( que vem)?\\b(?=(.*))`), m => {
          const resto = m[5]!.trim()
          const certo = m[1] || m[3] || m[4] || !resto || /^(sabado|domingo)$/.test(m[2]!) || /^(as |ao |a tarde|a noite|de manha|cedo|\d{1,2}(h|:)|[,.;])/.test(resto)
          if (!certo) return null
          const n = (DIAS.indexOf(m[2]!) - diaDaSemana(hoje) + 7) % 7 || 7
          const x = somaDias(hoje, n)
          return m[4] && x < segundaQueVem(hoje) ? somaDias(x, 7) : x
        })))

  // ---- hora ----
  const tarde = (h: number, resto: string) => (h < 12 && /\b(tarde|noite)\b/.test(resto) ? h + 12 : h)
  const monta = (h: number, m: number) => (h < 24 && m < 60 ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` : null)
  const TURNO = '(?: (?:da|de) (manha|tarde|noite))?'
  const hora = passado
    ? undefined
    : (pega(new RegExp(`(?:\\b(?:as|a partir das|para as|pras|pelas|umas) )?(?<![\\d,.])\\b(\\d{1,2}) ?h(?:oras?|s)?(?: ?(\\d{2}))?\\b${TURNO}`), m => {
        // "estudar 2h de histologia" e "por 2h" falam de duração
        const antes = P.slice(0, m.index)
        const depois = P.slice(m.index + m[0].length)
        if (/\b(por|durante|de|umas)\s*$/.test(antes) || (/^ (de|por|no|na) /.test(depois) && !/^(as|a partir|para as|pras|pelas)/.test(m[0]))) return null
        return monta(tarde(+m[1]!, m[3] ?? ''), +(m[2] ?? 0))
      }) ??
      pega(new RegExp(`(?:\\b(?:as|a partir das|para as|pras) )?\\b(\\d{1,2}):(\\d{2})\\b${TURNO}`), m => monta(tarde(+m[1]!, m[3] ?? ''), +m[2]!)) ??
      pega(new RegExp(`\\bas (\\d{1,2})(?: (?:da|de) (manha|tarde|noite)|(?=$|[,.;]))`), m => monta(tarde(+m[1]!, m[2] ?? ''), 0)) ??
      pega(/\b(?:ao |a )?meio[ -]dia\b/, () => '12:00'))

  if (!tipo) tipo = d || hora || o.repete || verbo ? 'tarefa' : 'nota'
  o.tipo = tipo
  if (tipo === 'tarefa') {
    if (hora) o.hora = hora
    if (o.repete) o.vence = primeira(o.repete, d ?? hoje)
    else if (d) o.vence = d
    // Só a hora: hoje, ou amanhã se ela já passou
    else if (hora) o.vence = hora > `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}` || agora.getHours() < 4 ? hoje : somaDias(hoje, 1)
    const m = mats.filter(m => m.nome.length > 2).sort((a, b) => b.nome.length - a.nome.length).find(m => ` ${P.replace(/[^\p{L}\d]+/gu, ' ')} `.includes(` ${plano(m.nome)} `))
    if (m) o.mat = m.id
  } else delete o.repete
  if (tipo === 'despesa') o.dia = d ?? hoje

  // Notas e ideias guardam o texto inteiro; só o "ideia:" do começo sai
  const cortes = tipo === 'nota' || tipo === 'ideia' ? fora.filter(([a]) => a === 0) : fora
  let t = ''
  let i = 0
  for (const [a, b] of [...cortes].sort((x, y) => x[0] - y[0])) {
    t += T.slice(i, a) + ' '
    i = b
  }
  t = (t + T.slice(i)).replace(/\s+/g, ' ').replace(/ ([,.;:!?])/g, '$1').trim()
  t = t.replace(/^[,;:.\-– ]+/, '').replace(/(?:[,;:\-– ]+|\s(?:até|para|pra|na|no|em|às|as|dia|de|com))+$/iu, '').trim()
  // "Gasto de 30 reais uber" fala do Uber: a palavra só diz o que a linha é
  if (tipo === 'despesa') t = t.replace(/^(?:gasto|recebimento)\s+(?=\S)/i, '').replace(/^(?:de|do|da|no|na|com|em)\s+/i, '')
  t ||= T
  o.titulo = t.charAt(0).toUpperCase() + t.slice(1)
  return o
}

/** "Corri 5 km em 27:30", "corrida 5,2km 30min ontem". Só vale para o que já foi corrido */
function corrida(P: string, hoje: Dia): Palpite | null {
  if (!/^(?:hoje |ontem )?(?:corri|corrida)\b/.test(P) || /\bamanha\b/.test(P)) return null
  const k = /(\d{1,3}(?:[.,]\d{1,2})?) ?(?:km|k|quilometros?)\b/.exec(P)
  if (!k) return null
  const r = P.replace(k[0], ' ')
  const m = /\b(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)\b/.exec(r)
  const h = /\b(\d{1,2}) ?h(?: ?(\d{1,2}))?(?: ?min\w*)?\b/.exec(r)
  const s = /\b(\d{1,3}) ?(?:minutos?|min|m)\b(?: ?e? ?(\d{1,2}) ?s\w*)?/.exec(r)
  const min = m ? +(m[1] ?? 0) * 60 + +m[2]! + +m[3]! / 60 : h ? +h[1]! * 60 + +(h[2] ?? 0) : s ? +s[1]! + +(s[2] ?? 0) / 60 : undefined
  // "Corrida 5 km" sem tempo pode ser um plano; "corri 5 km" já aconteceu
  if (min === undefined && !/\bcorri\b/.test(P)) return null
  const dia = /\banteontem\b/.test(P) ? somaDias(hoje, -2) : /\bontem\b/.test(P) ? somaDias(hoje, -1) : hoje
  return { tipo: 'corrida', titulo: 'Corrida', km: Number(k[1]!.replace(',', '.')), min, dia }
}

const segundaQueVem = (hoje: Dia) => somaDias(hoje, (8 - diaDaSemana(hoje)) % 7 || 7)

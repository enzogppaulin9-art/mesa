import type { Entrada, Linha, Valor } from '../../dados/esquema'
import type { Mudanca } from '../../dados/gravar'
import type { Palpite } from '../../motor/entende'
import { plano } from '../../motor/texto'
import { novaLinhaDe, numeroDe, textoDe } from '../nucleo/modulo'

/* Um lançamento é uma linha da planilha Dinheiro: o que sai tem valor negativo */
export const FORMA_ID: Record<string, string> = { Pix: 'pix', Cartão: 'cartao', Dinheiro: 'dinheiro' }

const PISTAS: [RegExp, string][] = [
  [/\b(uber|99|taxi|onibus|metro|gasolina|combustivel|posto|estacionamento|pedagio|passagem|brt)\b/, 'transporte'],
  [/\b(almoco|jantar|lanche|cafe|padaria|mercado|supermercado|restaurante|ifood|pizza|hamburguer|acai|feira|marmita|bar|sorvete)\b/, 'alimentacao'],
  [/\b(aluguel|condominio|luz|energia|agua|gas|internet|faxina)\b/, 'casa'],
  [/\b(mensalidade|faculdade|xerox|livro|livros|apostila|jaleco|congresso|curso)\b/, 'faculdade'],
  [/\b(farmacia|remedio|medico|consulta|exame|dentista|academia|psicologo)\b/, 'saude'],
  [/\b(cinema|show|festa|viagem|jogo|ingresso|corda|cordas|violao|guitarra)\b/, 'lazer'],
  [/\b(netflix|spotify|icloud|assinatura|prime|disney|youtube)\b/, 'assinaturas'],
  [/\b(roupa|tenis|camisa|shopee|amazon|presente|celular)\b/, 'compras'],
  [/\b(salario|bolsa|estagio|freela)\b/, 'trabalho'],
]
/** A categoria que ele deu da última vez para a mesma descrição; se não houver, uma pista pela palavra */
export function categoriaDe(descricao: string, L: Linha[], existe: (id: string) => boolean = () => true): string | undefined {
  const d = plano(descricao).replace(/\s+/g, ' ').trim()
  if (!d) return undefined
  let igual: Linha | undefined
  let parecida: Linha | undefined
  const p1 = d.split(' ')[0]!
  for (const l of L) {
    if (!textoDe(l.v.categoria)) continue
    const x = plano(textoDe(l.v.descricao)).trim()
    if (x === d && (!igual || l.mod > igual.mod)) igual = l
    else if (p1.length > 3 && x.split(' ')[0] === p1 && (!parecida || l.mod > parecida.mod)) parecida = l
  }
  const c = textoDe((igual ?? parecida)?.v.categoria) || PISTAS.find(([re]) => re.test(d))?.[1]
  return c && existe(c) ? c : undefined
}
export const lancaPalpite = (p: Palpite, categoria?: string): Mudanca =>
  novaLinhaDe('m-dinheiro', { data: p.dia, descricao: p.titulo.slice(0, 300), valor: (p.recebido ? 1 : -1) * (p.centavos ?? 0), categoria, forma: p.forma && FORMA_ID[p.forma] })
/** Gastos capturados antes de o Dinheiro existir. O id fixo evita repetir se vierem de dois aparelhos */
export const daEntrada = (E: Entrada[], L: Linha[]): Mudanca[] =>
  E.flatMap(e => [
    novaLinhaDe('m-dinheiro', { data: e.dia, descricao: e.texto.slice(0, 300), valor: (e.recebido ? 1 : -1) * (e.centavos ?? 0), categoria: categoriaDe(e.texto, L), forma: e.forma && FORMA_ID[e.forma] }, 'de-' + e.id),
    { tabela: 'entrada', id: e.id, campos: null } as Mudanca,
  ])

export interface Mes {
  L: Linha[]
  entrou: number
  saiu: number
  categorias: { id: string; v: number }[]
}
export function doMes(T: Linha[], mes: string, categoria?: string): Mes {
  const M = T.filter(l => textoDe(l.v.data).startsWith(mes))
  const soma = new Map<string, number>()
  let entrou = 0
  let saiu = 0
  for (const l of M) {
    const v = numeroDe(l.v.valor) ?? 0
    if (v > 0) entrou += v
    else {
      saiu -= v
      const c = textoDe(l.v.categoria)
      soma.set(c, (soma.get(c) ?? 0) - v)
    }
  }
  // As barras falam do que saiu: o filtro por categoria também
  const L = M.filter(l => categoria === undefined || (textoDe(l.v.categoria) === categoria && (numeroDe(l.v.valor) ?? 0) <= 0))
  L.sort((a, b) => ((a.v.data as Valor) === b.v.data ? b.criado - a.criado : (a.v.data as string) < (b.v.data as string) ? 1 : -1))
  return { L, entrou, saiu, categorias: [...soma].map(([id, v]) => ({ id, v })).filter(c => c.v > 0).sort((a, b) => b.v - a.v) }
}

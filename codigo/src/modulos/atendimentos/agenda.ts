import { bd } from '../../dados/banco'
import type { Dia } from '../../dados/datas'
import type { Linha, Valor } from '../../dados/esquema'
import { gravar, type Desfazer, type Mudanca } from '../../dados/gravar'
import { plano } from '../../motor/texto'
import { celulas, garantir, novaLinhaDe, numeroDe, textoDe } from '../nucleo/modulo'

/* Receber de um atendimento lança em Dinheiro com id fixo: corrigir ou desmarcar muda a mesma linha, nunca duplica */
export interface Dados {
  data: Dia
  hora?: string
  /** Nome digitado: se ainda não é cliente, vira um */
  cliente: string
  servicos: string[]
  valor?: number
  min?: number
  estado: string
  forma?: string
  notas?: string
}
export const listaDe = (v: Valor | undefined) => (Array.isArray(v) ? v : [])
const idDinheiro = (id: string) => 'at-' + id

async function noDinheiro(id: string, d: Pick<Dados, 'data' | 'estado' | 'valor' | 'forma'>, descricao: string): Promise<Mudanca[]> {
  const k = idDinheiro(id)
  const ja = await bd.linhas.get(k)
  if (d.estado === 'feito' && d.valor) {
    const v = { data: d.data, descricao, valor: d.valor, forma: d.forma }
    // Se ele trocou a categoria em Dinheiro, ela fica
    return [ja ? { tabela: 'linhas', id: k, campos: { lixo: undefined, v } } : novaLinhaDe('m-dinheiro', { ...v, categoria: 'atendimentos' }, k)]
  }
  return ja && !ja.lixo ? [{ tabela: 'linhas', id: k, campos: { lixo: Date.now() } }] : []
}
export async function salvar(l: Linha | undefined, d: Dados, clientes: Linha[], servicos: Linha[]): Promise<Desfazer> {
  await garantir('dinheiro')
  const M: Mudanca[] = []
  const nome = d.cliente.replace(/\s+/g, ' ').trim()
  let c = nome ? clientes.find(x => plano(textoDe(x.v.nome)).trim() === plano(nome))?.id : undefined
  if (nome && !c) {
    const m = novaLinhaDe('m-clientes', { nome })
    c = m.id
    M.push(m)
  }
  const v = { data: d.data, hora: d.hora || undefined, cliente: c ? [c] : undefined, servicos: d.servicos.length ? d.servicos : undefined, valor: d.valor || undefined, min: d.min || undefined, estado: d.estado, forma: d.estado === 'feito' ? d.forma : undefined, notas: d.notas?.trim() || undefined }
  const m = l ? celulas(l.id, v) : novaLinhaDe('m-atendimentos', v)
  M.push(m, ...(await noDinheiro(m.id, d, [nome || 'Atendimento', ...d.servicos.map(s => textoDe(servicos.find(x => x.id === s)?.v.nome))].filter(Boolean).join(', '))))
  return gravar(M)
}
export async function apagar(l: Linha): Promise<Desfazer> {
  const lixo = Date.now()
  const d = await bd.linhas.get(idDinheiro(l.id))
  return gravar([l.id, ...(d && !d.lixo ? [d.id] : [])].map(id => ({ tabela: 'linhas', id, campos: { lixo } })))
}
export const dadosDe = (l: Linha, clientes: Linha[]): Dados => ({
  data: textoDe(l.v.data),
  hora: textoDe(l.v.hora) || undefined,
  cliente: textoDe(clientes.find(c => c.id === listaDe(l.v.cliente)[0])?.v.nome),
  servicos: listaDe(l.v.servicos),
  valor: numeroDe(l.v.valor),
  min: numeroDe(l.v.min),
  estado: textoDe(l.v.estado) || 'marcado',
  forma: textoDe(l.v.forma) || undefined,
  notas: textoDe(l.v.notas) || undefined,
})
const minutos = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3, 5)
/** Outro horário marcado que bate com este. Sem duração, conta uma hora */
export function bate(A: Linha[], d: Pick<Dados, 'data' | 'hora' | 'min'>, menos?: string): Linha | undefined {
  if (!d.hora) return undefined
  const a = minutos(d.hora)
  const b = a + (d.min || 60)
  return A.find(l => {
    const h = textoDe(l.v.hora)
    if (l.id === menos || l.v.data !== d.data || !/^\d\d:\d\d$/.test(h) || !['marcado', 'feito'].includes(textoDe(l.v.estado) || 'marcado')) return false
    return minutos(h) < b && minutos(h) + (numeroDe(l.v.min) || 60) > a
  })
}
/** Só os números, com 55 quando falta: serve para abrir a conversa no WhatsApp */
export function zap(fone: string): string | null {
  const n = fone.replace(/\D/g, '').replace(/^0+/, '')
  return n.length === 10 || n.length === 11 ? '55' + n : n.length >= 12 && n.length <= 15 ? n : null
}

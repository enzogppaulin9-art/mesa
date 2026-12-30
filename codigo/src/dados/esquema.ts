import { z } from 'zod'

/* Um esquema por tabela. Nada entra no banco sem passar por aqui, nem o que vem de um backup. */
const dia = z.string().regex(/^\d{4}-(0\d|1[0-2])-([0-2]\d|3[01])$/)
const registro = {
  id: z.string().regex(/^[\w-]{1,60}$/),
  criado: z.number(),
  mod: z.number(),
  /** Quando foi para a lixeira. Some de vez 30 dias depois */
  lixo: z.number().optional(),
  /** Relógio de cada campo, para juntar mudanças de dois aparelhos (ver relogio.ts) */
  r: z.record(z.string(), z.string()).optional(),
}

export const Repete = z.discriminatedUnion('t', [
  z.object({ t: z.literal('dia') }),
  z.object({ t: z.literal('util') }),
  /** 0 é domingo */
  z.object({ t: z.literal('semana'), d: z.array(z.number().int().min(0).max(6)).min(1).max(7) }),
  z.object({ t: z.literal('mes'), d: z.number().int().min(1).max(31) }),
])
export type Repete = z.infer<typeof Repete>

export const Tarefa = z.object({
  ...registro,
  titulo: z.string().min(1).max(300),
  detalhe: z.string().max(5000).optional(),
  estado: z.enum(['aberta', 'feita']),
  feitaEm: z.number().optional(),
  vence: dia.optional(),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  repete: Repete.optional(),
  /** Matéria do Caderno. Ele continua dono do nome e da cor */
  mat: z.string().max(60).optional(),
})
export type Tarefa = z.infer<typeof Tarefa>

export const FORMAS = ['Pix', 'Cartão', 'Dinheiro'] as const
export const Entrada = z.object({
  ...registro,
  tipo: z.enum(['nota', 'ideia', 'despesa']),
  texto: z.string().min(1).max(20000),
  centavos: z.number().int().min(0).optional(),
  /** true quando o dinheiro entrou, em vez de sair */
  recebido: z.boolean().optional(),
  forma: z.enum(FORMAS).optional(),
  dia: dia.optional(),
})
export type Entrada = z.infer<typeof Entrada>

export const ESQUEMAS = { tarefas: Tarefa, entrada: Entrada }
export type Tabela = keyof typeof ESQUEMAS
export type Registro = { tarefas: Tarefa; entrada: Entrada }
export const TABELAS = Object.keys(ESQUEMAS) as Tabela[]

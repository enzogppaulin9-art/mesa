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
  /** Meta que esta tarefa ajuda a cumprir */
  meta: z.string().max(60).optional(),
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

const idSolto = z.string().regex(/^[\w-]{1,60}$/)

export const MODULOS = ['treino', 'musicas', 'dinheiro', 'foco', 'habitos', 'metas', 'semana', 'atendimentos', 'psicologa'] as const
export type Modulo = (typeof MODULOS)[number]
/** Uma página da árvore. Quando é planilha, a tabela `bases` tem um registro com o mesmo id */
export const Pagina = z.object({
  ...registro,
  nome: z.string().max(200),
  pai: idSolto.optional(),
  ordem: z.number(),
  tipo: z.enum(['texto', 'planilha']),
  fav: z.boolean().optional(),
  tags: z.array(z.string().min(1).max(40)).max(30).optional(),
  modelo: z.boolean().optional(),
  /** Planilha que faz parte de um módulo: fica fora da árvore e abre pela tela dele */
  modulo: z.enum(MODULOS).optional(),
  /** O conteúdo no formato do editor */
  blocos: z.array(z.unknown()).optional(),
  /** O mesmo conteúdo só em texto, para a busca */
  texto: z.string().optional(),
  /** Páginas citadas com [[ ]] */
  liga: z.array(idSolto).optional(),
})
export type Pagina = z.infer<typeof Pagina>

export const TIPOS = ['texto', 'numero', 'moeda', 'data', 'caixa', 'escolha', 'varias', 'link', 'relacao', 'formula', 'resumo'] as const
export type Tipo = (typeof TIPOS)[number]
export const FORMATOS = ['auto', 'numero', 'moeda', 'porcento', 'data', 'texto'] as const
export type Formato = (typeof FORMATOS)[number]
export const CONTAS = ['conta', 'soma', 'media', 'min', 'max', 'lista'] as const
export type Conta = (typeof CONTAS)[number]
export const Opcao = z.object({ id: idSolto, nome: z.string().min(1).max(200), cor: z.number().int().min(0).max(7) })
export type Opcao = z.infer<typeof Opcao>
export const Coluna = z.object({
  id: idSolto,
  nome: z.string().min(1).max(120),
  tipo: z.enum(TIPOS),
  larg: z.number().int().min(60).max(900).optional(),
  opcoes: z.array(Opcao).max(500).optional(),
  /** Como mostrar o resultado de número, fórmula e resumo */
  fmt: z.enum(FORMATOS).optional(),
  casas: z.number().int().min(0).max(8).optional(),
  /** Fórmula guardada com os ids das colunas, para trocar um nome não quebrar nada */
  f: z.string().max(8000).optional(),
  /** Planilha para onde a relação aponta */
  rel: idSolto.optional(),
  /** Junta valores das linhas relacionadas */
  junta: z.object({ por: idSolto, col: idSolto.optional(), op: z.enum(CONTAS) }).optional(),
})
export type Coluna = z.infer<typeof Coluna>

export const Base = z.object({
  ...registro,
  colunas: z.array(Coluna).min(1).max(200),
  /** Linha do total: texto, ou fórmula começando com "=" */
  total: z.record(z.string(), z.string().max(8000)).optional(),
  /** Mostrar as linhas do dia no Hoje */
  hoje: z.object({ data: idSolto, estado: idSolto.optional() }).optional(),
})
export type Base = z.infer<typeof Base>

export const Valor = z.union([z.string().max(200000), z.number(), z.boolean(), z.array(z.string().max(60)).max(2000)])
export type Valor = z.infer<typeof Valor>
export const Linha = z.object({ ...registro, base: idSolto, ordem: z.number(), v: z.record(z.string(), Valor) })
export type Linha = z.infer<typeof Linha>

export const Regra = z.object({ col: idSolto, op: z.string().max(20), v: Valor.optional() })
export type Regra = z.infer<typeof Regra>
export interface Grupo {
  e: 'e' | 'ou'
  L: (Regra | Grupo)[]
}
export const Grupo: z.ZodType<Grupo> = z.lazy(() => z.object({ e: z.enum(['e', 'ou']), L: z.array(z.union([Regra, Grupo])).max(100) }))
export const JEITOS = ['tabela', 'quadro', 'calendario', 'galeria', 'grafico'] as const
export type Jeito = (typeof JEITOS)[number]
export const Visao = z.object({
  ...registro,
  base: idSolto,
  nome: z.string().min(1).max(80),
  jeito: z.enum(JEITOS),
  ordem: z.number(),
  filtro: Grupo.optional(),
  ordens: z.array(z.object({ col: idSolto, desc: z.boolean().optional() })).max(10).optional(),
  ocultas: z.array(idSolto).optional(),
  /** Quadro: coluna das pilhas. Calendário: coluna da data */
  por: idSolto.optional(),
  grafico: z.object({ forma: z.enum(['barras', 'linha']), x: idSolto, y: idSolto.optional(), op: z.enum(['conta', 'soma', 'media', 'min', 'max']) }).optional(),
})
export type Visao = z.infer<typeof Visao>

/** Os dados do arquivo ficam em `arquivos`, com o mesmo id */
export const Anexo = z.object({ ...registro, nome: z.string().max(300), tipo: z.string().max(120), bytes: z.number().int().min(0), pagina: idSolto.optional() })
export type Anexo = z.infer<typeof Anexo>

/** Escolhas que precisam ir no backup e nos outros aparelhos: a semana de treino, os tempos do foco */
export const Ajuste = z.object({ ...registro, v: z.unknown() })
export type Ajuste = z.infer<typeof Ajuste>

/** O mesmo campo mudou em dois aparelhos antes de eles se falarem. Fica o mais novo, e o outro espera aqui */
export const Conflito = z.object({
  ...registro,
  tipo: z.enum(['campo', 'voltou', 'trecho']),
  tabela: z.string().max(20),
  alvo: idSolto,
  campo: z.string().max(130).optional(),
  ficou: z.unknown().optional(),
  outro: z.unknown().optional(),
  /** Relógio do que não ficou: quando e em qual aparelho */
  de: z.string().max(60),
})
export type Conflito = z.infer<typeof Conflito>

export const PEDIDOS = ['entrada', 'semana', 'planilha'] as const
/** Um pedido ao Claude. Quem responde é o caderno online, quando é aberto */
export const Pedido = z.object({
  ...registro,
  tipo: z.enum(PEDIDOS),
  pede: z.string().max(200000),
  estado: z.enum(['espera', 'pronto', 'erro', 'visto']),
  resposta: z.string().max(200000).optional(),
  /** A que se refere: a segunda-feira da semana */
  alvo: z.string().max(60).optional(),
})
export type Pedido = z.infer<typeof Pedido>

export const ESQUEMAS = { tarefas: Tarefa, entrada: Entrada, paginas: Pagina, bases: Base, linhas: Linha, visoes: Visao, anexos: Anexo, ajustes: Ajuste, conflitos: Conflito, pedidos: Pedido }
export type Registro = { tarefas: Tarefa; entrada: Entrada; paginas: Pagina; bases: Base; linhas: Linha; visoes: Visao; anexos: Anexo; ajustes: Ajuste; conflitos: Conflito; pedidos: Pedido }
export type Tabela = keyof Registro
export const TABELAS = Object.keys(ESQUEMAS) as Tabela[]

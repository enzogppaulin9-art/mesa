import type { Bloco } from './markdown'

/* Modelos que já vêm prontos. Os dele são páginas marcadas como modelo */
type T = [string, string] | [string, string, Record<string, unknown>]
const faz = (L: T[]): Bloco[] => L.map(([type, text, props]) => ({ type, ...(props ? { props } : {}), content: text ? [{ type: 'text', text, styles: {} }] : [], children: [] }))
const h = (t: string): T => ['heading', t, { level: 2 }]
const li: T = ['bulletListItem', '']
const ck: T = ['checkListItem', '']
export const PRONTOS: { id: string; nome: string; diz: string; blocos: () => Bloco[] }[] = [
  { id: 'semana', nome: 'Revisão da semana', diz: 'O que andou, o que travou e o foco da próxima', blocos: () => faz([h('O que andou'), li, h('O que travou e por quê'), li, h('O que vou deixar de lado'), li, h('Foco da próxima semana'), ck, ck, ck]) },
  { id: 'projeto', nome: 'Projeto', diz: 'Resultado, passos e anotações', blocos: () => faz([['aviso', 'Pronto quando: ', { tipo: 'meta' }], h('Próximos passos'), ck, ck, h('Decisões'), li, h('Anotações'), ['paragraph', '']]) },
  { id: 'reuniao', nome: 'Reunião ou conversa', diz: 'Assuntos, combinados e pendências', blocos: () => faz([['paragraph', 'Com: '], h('Assuntos'), li, h('O que ficou combinado'), li, h('Pendências'), ck]) },
  { id: 'livro', nome: 'Livro ou curso', diz: 'Ideias principais e o que usar', blocos: () => faz([['paragraph', 'Autor: '], h('Ideias principais'), li, h('Trechos'), ['quote', ''], h('O que vou usar'), ck]) },
]

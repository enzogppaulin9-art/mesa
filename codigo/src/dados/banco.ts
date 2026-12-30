import Dexie, { type EntityTable } from 'dexie'
import { cofre } from './cofre'
import type { Ajuste, Anexo, Base, Conflito, Entrada, Linha, Pagina, Pedido, Tabela, Tarefa, Visao } from './esquema'

/** Uma mudança que ainda não foi para outro aparelho. Várias mudanças no mesmo registro viram uma só */
export interface NaFila {
  n: number
  tabela: Tabela
  id: string
  op: 'por' | 'tirar'
  campos: string[]
  em: number
  /** O relógio que cada campo tinha no servidor. Vazio até a sincronização ser ligada */
  de?: Record<string, string>
  /** Como estavam, no servidor, os campos que se juntam por dentro (ver sync/junta.ts) */
  velho?: Record<string, unknown>
  /** Só em 'tirar': a última versão que se viu e a hora em que saiu */
  vista?: string
  marca?: string
}
/** Cópia inteira dos dados: uma por dia e uma antes de cada restauração */
export interface Foto {
  id: string
  quando: number
  motivo: 'dia' | 'antes'
  itens: number
  /** Comprimida; as primeiras versões guardavam o texto puro */
  dados: string | Uint8Array
}
export interface Arquivo {
  id: string
  blob: Blob
}
export interface Conf {
  id: string
  v: unknown
}

class Banco extends Dexie {
  tarefas!: EntityTable<Tarefa, 'id'>
  entrada!: EntityTable<Entrada, 'id'>
  paginas!: EntityTable<Pagina, 'id'>
  bases!: EntityTable<Base, 'id'>
  linhas!: EntityTable<Linha, 'id'>
  visoes!: EntityTable<Visao, 'id'>
  anexos!: EntityTable<Anexo, 'id'>
  ajustes!: EntityTable<Ajuste, 'id'>
  conflitos!: EntityTable<Conflito, 'id'>
  pedidos!: EntityTable<Pedido, 'id'>
  arquivos!: EntityTable<Arquivo, 'id'>
  fila!: EntityTable<NaFila, 'n'>
  fotos!: EntityTable<Foto, 'id'>
  conf!: EntityTable<Conf, 'id'>

  constructor() {
    // Sem o cache do Dexie: ele guardaria linhas trancadas depois de o PIN abrir (dados/cofre.ts)
    super('mesa', { cache: 'disabled' })
    // Cada mudança de formato entra como uma versão nova, com upgrade(), e nunca muda uma antiga
    this.version(1).stores({
      tarefas: 'id, estado, vence, mat, lixo',
      entrada: 'id, criado, lixo',
      fila: '++n, &[tabela+id]',
      fotos: 'id, quando',
      conf: 'id',
    })
    // Fase 2: páginas e planilhas. Só tabelas novas, nada antigo muda
    this.version(2).stores({
      paginas: 'id, pai, lixo',
      bases: 'id, lixo',
      linhas: 'id, [base+ordem], lixo',
      visoes: 'id, base, lixo',
      anexos: 'id, lixo',
      arquivos: 'id',
    })
    // Fase 3: os módulos são planilhas; só os ajustes deles ganham uma tabela
    this.version(3).stores({ ajustes: 'id, lixo' })
    // Fase 5: o que mudou em dois aparelhos ao mesmo tempo e os pedidos ao Claude
    this.version(4).stores({ conflitos: 'id, lixo', pedidos: 'id, lixo' })
    this.use(cofre)
  }
}

export const bd = new Banco()

export const leConf = async <T>(id: string): Promise<T | undefined> => (await bd.conf.get(id))?.v as T | undefined
export const poeConf = (id: string, v: unknown) => bd.conf.put({ id, v })

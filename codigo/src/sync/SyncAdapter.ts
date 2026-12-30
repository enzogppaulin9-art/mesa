/* O que a sincronização precisa de um servidor. Tudo que passa por aqui já está cifrado: o adaptador só leva e traz.
   Hoje há um, o do Supabase (supabase.ts). O backup em .zip é o outro caminho, manual, em dados/copia.ts. */
export type Item = [nome: string, cifrado: string]
export interface Lote {
  /** Até que versão isto vai */
  ate: number
  mais: boolean
  /** Nome da cópia no servidor. Se mudou, ela foi criada de novo e tudo precisa ir outra vez */
  era: string
  itens: Item[]
}
export interface SyncAdapter {
  ler(desde: number, ate: number, depois: string): Promise<Lote>
  /** null: alguém mandou algo antes. É preciso ler, juntar e tentar de novo */
  mandar(rev: number, itens: Item[]): Promise<number | null>
  /** Arquivos que já estão inteiros no servidor */
  arquivos(): Promise<Set<string>>
  lerArquivo(nome: string): Promise<string | null>
  mandarArquivo(nome: string, cifrado: string): Promise<void>
  tirarArquivos(nomes: string[]): Promise<void>
  aparelhos(): Promise<{ bytes: number; L: { ap: string; tipo: string; visto: number }[] }>
  sair(ap: string): Promise<void>
  apagarTudo(): Promise<void>
}
/** semrede: sem internet. mudo: não respondeu. pausado: o projeto dormiu. chave: não aceita mais este aparelho. cheio: acabou o espaço. outra: já há uma cópia com outra chave */
export type Falha = 'semrede' | 'mudo' | 'pausado' | 'chave' | 'cheio' | 'outra' | 'pedido'
export class ErroSync extends Error {
  constructor(public cod: Falha) {
    super(cod)
  }
}

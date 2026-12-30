import { bd } from './banco'
import { gravar, type Mudanca } from './gravar'
import { novoId } from './relogio'

/* Imagens e PDFs das páginas. A ficha (nome, tamanho) anda junto com os outros dados;
   o arquivo em si fica em uma tabela só dele, para nada mais ficar pesado. */
export const PREFIXO = 'anexo:'
export const GRANDE = 5 * 1024 * 1024
export const LIMITE = 100 * 1024 * 1024
export class ErroAnexo extends Error {}

export async function guardarAnexo(f: File, pagina?: string): Promise<string> {
  if (f.size > LIMITE) throw new ErroAnexo('Este arquivo passa de 100 MB. Guarde no Drive e cole o link aqui.')
  const id = novoId()
  // Copiado para a memória: no Android, um arquivo escolhido pode sumir antes de ser gravado
  const blob = new Blob([await f.arrayBuffer()], { type: f.type })
  await bd.arquivos.put({ id, blob })
  await gravar([{ tabela: 'anexos', id, campos: { nome: f.name.slice(0, 300) || 'arquivo', tipo: f.type.slice(0, 120), bytes: f.size, pagina } }])
  return PREFIXO + id
}
const abertos = new Map<string, Promise<string>>()
/** Endereço temporário para mostrar um anexo. Endereço comum passa direto */
export function enderecoDe(url: string): Promise<string> {
  if (!url.startsWith(PREFIXO)) return Promise.resolve(url)
  let p = abertos.get(url)
  if (!p) {
    p = bd.arquivos.get(url.slice(PREFIXO.length)).then(a => {
      if (a) return URL.createObjectURL(a.blob)
      abertos.delete(url)
      return ''
    })
    abertos.set(url, p)
  }
  return p
}
export const anexosDe = (blocos: unknown): string[] => [...JSON.stringify(blocos ?? '').matchAll(/"anexo:([\w-]{1,60})"/g)].map(m => m[1]!)

/** Arquivo que nenhuma página usa espera 30 dias antes de sair, para desfazer e restaurar funcionarem */
export async function limparAnexos(agora = Date.now()) {
  const usados = new Set<string>()
  await bd.paginas.each(p => anexosDe(p.blocos).forEach(a => usados.add(a)))
  const M: Mudanca[] = []
  const fora: string[] = []
  for (const a of await bd.anexos.toArray()) {
    if (usados.has(a.id)) a.lixo && M.push({ tabela: 'anexos', id: a.id, campos: { lixo: undefined } })
    else if (!a.lixo) M.push({ tabela: 'anexos', id: a.id, campos: { lixo: agora } })
    else if (a.lixo < agora - 30 * 864e5) M.push({ tabela: 'anexos', id: a.id, campos: null }), fora.push(a.id)
  }
  if (M.length) await gravar(M)
  await bd.arquivos.bulkDelete(fora)
  return fora.length
}
export const espacoAnexos = async () => {
  let s = 0
  await bd.anexos.each(a => void (s += a.bytes))
  return s
}
export const tamanho = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024)).toLocaleString('pt-BR')} KB` : `${(b / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`)

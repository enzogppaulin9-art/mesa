import { gravar, type Desfazer, type Mudanca } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { lojaPaginas } from '../../dados/vivo'
import { acharPagina, limpaTag, ordemNova } from '../paginas/arvore'
import { ligacoes, soTexto, type Bloco, type Pedaco } from '../paginas/markdown'
import { plano } from '../../motor/texto'

/** Traz arquivos .md, do Obsidian ou de outro app. [[Nome]] vira link para a página com esse nome */
export async function trazerMarkdown(A: { nome: string; texto: string }[], pai?: string): Promise<{ desfazer: Desfazer; abrir: string }> {
  const ed = (await import('../paginas/Editor')).novoEditor()
  const P = A.map(a => {
    let t = a.texto.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n')
    let tags: string[] = []
    const frente = /^---\n([\s\S]*?)\n---\n?/.exec(t)
    if (frente) {
      t = t.slice(frente[0].length)
      const linha = /^tags:[ \t]*(.*(?:\n[ \t]*- .*)*)/m.exec(frente[1]!)
      if (linha) tags = [...new Set(linha[1]!.replace(/[[\]"']/g, '').split(/,|\n\s*-|^\s*- /).map(limpaTag).filter(Boolean))].slice(0, 30)
    }
    const tit = /^\s*# (.+)\n*/.exec(t)
    if (tit) t = t.slice(tit[0].length)
    return { id: novoId(), nome: (tit?.[1] ?? a.nome.replace(/\.(md|markdown|txt)$/i, '')).trim().slice(0, 200), arquivo: a.nome.replace(/\.(md|markdown|txt)$/i, ''), t, tags }
  })
  const acha = (n: string) => {
    const q = n.split('|')[0]!.split('#')[0]!.split('/').at(-1)!.trim()
    const p = P.find(p => plano(p.arquivo) === plano(q) || plano(p.nome) === plano(q)) ?? (lojaPaginas.dados && acharPagina(lojaPaginas.dados, q))
    return p && { id: p.id, nome: p.nome }
  }
  const liga = (L: Bloco[]): Bloco[] =>
    L.map(b => ({
      ...b,
      ...(Array.isArray(b.content)
        ? {
            content: b.content.flatMap((c): Pedaco[] => {
              if (c.type !== 'text' || !c.text?.includes('[[')) return [c]
              return c.text.split(/(\[\[[^\]\n]+\]\])/).flatMap((s): Pedaco[] => {
                const p = /^\[\[.+\]\]$/.test(s) ? acha(s.slice(2, -2)) : null
                return p ? [{ type: 'pagina', props: p }] : s ? [{ ...c, text: s }] : []
              })
            }),
          }
        : {}),
      ...(b.children ? { children: liga(b.children) } : {}),
    }))
  let ordem = ordemNova(lojaPaginas.dados, pai)
  const M: Mudanca[] = []
  for (const p of P) {
    const blocos = liga((await ed.tryParseMarkdownToBlocks(p.t)) as unknown as Bloco[])
    M.push({ tabela: 'paginas', id: p.id, campos: { nome: p.nome, tipo: 'texto', pai, ordem: ordem++, blocos, texto: soTexto(blocos), liga: ligacoes(blocos), ...(p.tags.length ? { tags: p.tags } : {}) } })
  }
  return { desfazer: await gravar(M), abrir: P[0]!.id }
}

/* Lê o conteúdo de uma página sem precisar do editor: para a busca, os links entre páginas e o backup em Markdown */
export interface Pedaco {
  type?: string
  text?: string
  styles?: Record<string, unknown>
  href?: string
  content?: Pedaco[]
  props?: Record<string, unknown>
}
export interface Bloco {
  id?: string
  type?: string
  props?: Record<string, unknown>
  content?: Pedaco[] | string | { type?: string; rows?: { cells?: (Pedaco[] | { content?: Pedaco[] })[] }[] }
  children?: Bloco[]
}
type Nome = (id: string) => string | undefined
const celulas = (b: Bloco): Pedaco[][][] => {
  const c = b.content
  return c && typeof c === 'object' && 'rows' in c ? (c.rows ?? []).map(r => (r.cells ?? []).map(x => (Array.isArray(x) ? x : (x.content ?? [])))) : []
}
const linha = (c: Bloco['content']): Pedaco[] => (Array.isArray(c) ? c : typeof c === 'string' ? [{ type: 'text', text: c }] : [])
const puro = (L: Pedaco[], nome?: Nome): string => L.map(p => (p.type === 'pagina' ? (nome?.(String(p.props?.id)) ?? String(p.props?.nome ?? '')) : (p.text ?? (p.content ? puro(p.content, nome) : '')))).join('')

export function soTexto(L: Bloco[] | undefined, nome?: Nome): string {
  const R: string[] = []
  const anda = (B: Bloco[]) => {
    for (const b of B) {
      const t = puro(linha(b.content), nome) || (b.props?.caption as string) || ''
      if (t) R.push(t)
      for (const r of celulas(b)) R.push(r.map(c => puro(c, nome)).join(' '))
      if (b.type === 'image' || b.type === 'file') R.push(String(b.props?.name ?? ''))
      if (b.children?.length) anda(b.children)
    }
  }
  anda(L ?? [])
  return R.filter(Boolean).join('\n')
}
export function ligacoes(L: Bloco[] | undefined): string[] {
  const S = new Set<string>()
  JSON.stringify(L ?? [], (_, v) => {
    if (v && typeof v === 'object' && v.type === 'pagina' && typeof v.props?.id === 'string') S.add(v.props.id)
    return v
  })
  return [...S]
}

const escapa = (s: string) => s.replace(/([\\`*_[\]<>])/g, '\\$1')
function rico(L: Pedaco[], nome: Nome): string {
  return L.map(p => {
    if (p.type === 'pagina') return `[[${nome(String(p.props?.id)) ?? p.props?.nome ?? ''}]]`
    if (p.type === 'link') return `[${rico(p.content ?? [], nome)}](${p.href ?? ''})`
    let s = p.text ?? ''
    const e = p.styles ?? {}
    if (!s.trim()) return s
    if (e.code) return '`' + s + '`'
    const [, a, m, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!
    s = escapa(m!)
    if (e.bold) s = `**${s}**`
    if (e.italic) s = `*${s}*`
    if (e.strike) s = `~~${s}~~`
    return a + s + z
  }).join('')
}
/** arquivo: endereço de um anexo dentro do .zip */
export function paraMarkdown(L: Bloco[] | undefined, nome: Nome, arquivo: (url: string) => string = u => u): string {
  const anda = (B: Bloco[], pre: string): string => {
    let n = 0
    let solta = true
    let r = ''
    for (const b of B) {
      const t = rico(linha(b.content), nome)
      const lista = /ListItem$/.test(b.type ?? '')
      n = b.type === 'numberedListItem' ? (n ? n + 1 : Number(b.props?.start ?? 1)) : 0
      if (r && !(lista && !solta)) r += pre.trimEnd() + '\n'
      solta = !lista
      const poe = (s: string) => (r += s.split('\n').map((x, i) => (i ? pre : pre) + x).join('\n') + '\n')
      switch (b.type) {
        case 'heading':
          poe('#'.repeat(Math.min(6, Number(b.props?.level ?? 1) + 1)) + ' ' + t)
          break
        case 'bulletListItem':
        case 'toggleListItem':
          poe('- ' + t.replace(/\n/g, '\n  '))
          break
        case 'numberedListItem':
          poe(`${n}. ` + t.replace(/\n/g, '\n   '))
          break
        case 'checkListItem':
          poe(`- [${b.props?.checked ? 'x' : ' '}] ` + t)
          break
        case 'quote':
          poe('> ' + t.replace(/\n/g, '\n> '))
          break
        case 'aviso':
          poe('> **Aviso:** ' + t.replace(/\n/g, '\n> '))
          break
        case 'codeBlock':
          poe('```' + (b.props?.language && b.props.language !== 'text' ? b.props.language : '') + '\n' + puro(linha(b.content)) + '\n```')
          break
        case 'divider':
          poe('---')
          break
        case 'image':
          poe(`![${b.props?.caption || b.props?.name || ''}](${arquivo(String(b.props?.url ?? ''))})`)
          break
        case 'file':
          poe(`[${b.props?.name || 'arquivo'}](${arquivo(String(b.props?.url ?? ''))})`)
          break
        case 'table': {
          const T = celulas(b).map(l => l.map(c => rico(c, nome).replace(/\|/g, '\\|').replace(/\n/g, ' ')))
          if (T.length) poe([T[0]!, T[0]!.map(() => '---'), ...T.slice(1)].map(l => `| ${l.join(' | ')} |`).join('\n'))
          break
        }
        default:
          poe(t)
      }
      if (b.children?.length) r += anda(b.children, pre + (lista ? (b.type === 'numberedListItem' ? '   ' : '  ') : ''))
    }
    return r
  }
  return anda(L ?? [], '')
}

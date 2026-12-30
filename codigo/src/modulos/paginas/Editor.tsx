import { BlockNoteEditor, BlockNoteSchema, defaultBlockSpecs, defaultInlineContentSpecs } from '@blocknote/core'
import { filterSuggestionItems, insertOrUpdateBlockForSlashMenu, SuggestionMenu } from '@blocknote/core/extensions'
import { pt } from '@blocknote/core/locales'
import { BlockNoteView } from '@blocknote/mantine'
import '@blocknote/mantine/style.css'
import { createReactBlockSpec, createReactInlineContentSpec, getDefaultReactSlashMenuItems, SuggestionMenuController, useCreateBlockNote, type DefaultReactSuggestionItem } from '@blocknote/react'
import { autoPlacement, offset, shift, size } from '@floating-ui/react'
import { AlertTriangle, Bold, FilePlus2, Heading2, IndentDecrease, IndentIncrease, Info, Lightbulb, Link2, List, ListChecks, Megaphone, Paperclip, Plus, Target, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { aviso } from '../../app/avisos'
import { daqui, ir } from '../../app/rota'
import { alturaTeclado } from '../../app/teclado'
import { useTemaVisto } from '../../app/tema'
import { enderecoDe, ErroAnexo, GRANDE, guardarAnexo, PREFIXO, tamanho } from '../../dados/arquivos'
import { bd } from '../../dados/banco'
import { aoGravar, gravar } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { igual, juntarTexto } from '../../sync/junta'
import { antesDeJuntar } from '../../sync/volta'
import { lojaPaginas, usePaginas } from '../../dados/vivo'
import { plano } from '../../motor/texto'
import { abre, caminho, nomeDe, novaPagina } from './arvore'
import { IconePagina } from './Arvore'
import { ligacoes, soTexto, type Bloco } from './markdown'

const AVISOS = { dica: [Lightbulb, 'Dica', 'var(--m5)'], info: [Info, 'Informação', 'var(--m4)'], meta: [Target, 'Meta', 'var(--m1)'], cuidado: [AlertTriangle, 'Cuidado', 'var(--m7)'] } as const
type TipoAviso = keyof typeof AVISOS

const Destaque = createReactBlockSpec(
  { type: 'aviso', propSchema: { tipo: { default: 'dica', values: ['dica', 'info', 'meta', 'cuidado'] } }, content: 'inline' },
  {
    render: ({ block, editor, contentRef }) => {
      const tipo = block.props.tipo as TipoAviso
      const [I, nome, cor] = AVISOS[tipo]
      const L = Object.keys(AVISOS) as TipoAviso[]
      return (
        <div className="flex w-full items-start gap-2.5 rounded-xl bg-suave px-3 py-2.5">
          <button
            type="button"
            contentEditable={false}
            aria-label={`${nome}. Trocar o tipo do destaque`}
            title={nome}
            onClick={() => editor.updateBlock(block, { type: 'aviso', props: { tipo: L[(L.indexOf(tipo) + 1) % L.length]! } })}
            className="-m-2 grid size-10 flex-none place-items-center rounded-lg hover:bg-forte"
          >
            <I size={21} aria-hidden style={{ color: cor }} />
          </button>
          <div ref={contentRef} className="min-w-0 flex-1" />
        </div>
      )
    },
  },
)

/** Link para outra página. Mostra sempre o nome atual dela */
function LinkPagina({ id, nome }: { id: string; nome: string }) {
  const p = usePaginas()?.get(id)
  const some = !p || !!p.lixo
  return (
    <a
      href={'#/' + abre(id)}
      contentEditable={false}
      onClick={e => {
        e.preventDefault()
        if (some) aviso(p ? 'Esta página está na lixeira.' : 'Esta página foi apagada.')
        else ir(abre(id))
      }}
      className={`rounded-md px-0.5 font-semibold underline decoration-1 underline-offset-4 ${some ? 'text-ink2 line-through' : 'text-tinta hover:bg-suave'}`}
    >
      {p ? nomeDe(p) : nome || 'Página apagada'}
    </a>
  )
}
const LigaPagina = createReactInlineContentSpec(
  { type: 'pagina', propSchema: { id: { default: '' }, nome: { default: '' } }, content: 'none' },
  { render: ({ inlineContent: { props } }) => <LinkPagina id={props.id} nome={props.nome} /> },
)

const { audio: _a, video: _v, ...blocos } = defaultBlockSpecs
export const esquema = BlockNoteSchema.create({ blockSpecs: { ...blocos, aviso: Destaque() }, inlineContentSpecs: { ...defaultInlineContentSpecs, pagina: LigaPagina } })
/** Editor sem tela, para ler Markdown */
export const novoEditor = () => BlockNoteEditor.create({ schema: esquema })
export type MeuEditor = typeof esquema.BlockNoteEditor

const s = pt.slash_menu
const menu = (o: { title: string; subtext: string; aliases: string[]; group: string }, title: string, subtext: string) => ({ ...o, title, subtext })
const textos: typeof pt = {
  ...pt,
  slash_menu: {
    ...s,
    paragraph: menu(s.paragraph, 'Texto', 'Parágrafo comum'),
    heading: menu(s.heading, 'Título 1', 'O maior'),
    heading_2: menu(s.heading_2, 'Título 2', 'Para as partes da página'),
    heading_3: menu(s.heading_3, 'Título 3', 'Para dividir uma parte'),
    bullet_list: menu(s.bullet_list, 'Lista', 'Com pontos'),
    numbered_list: menu(s.numbered_list, 'Lista numerada', '1, 2, 3'),
    check_list: menu(s.check_list, 'Lista para marcar', 'Cada item tem uma caixinha'),
    toggle_list: menu(s.toggle_list, 'Texto que abre e fecha', 'Guarda detalhes dentro'),
    quote: menu(s.quote, 'Citação', 'Um trecho de alguém'),
    code_block: menu(s.code_block, 'Código', 'Mantém os espaços e as linhas'),
    table: menu(s.table, 'Tabela simples', 'Para contas e filtros, crie uma planilha'),
    image: menu(s.image, 'Imagem', 'Do aparelho ou de um link'),
    file: menu(s.file, 'Arquivo ou PDF', 'Fica guardado na Mesa'),
    divider: menu(s.divider, 'Linha divisória', 'Separa duas partes'),
  },
  placeholders: { ...pt.placeholders, default: 'Escreva, ou digite / para ver os blocos', toggleListItem: 'Texto que abre e fecha', bulletListItem: 'Item', numberedListItem: 'Item', checkListItem: 'Item' },
  toggle_blocks: { ...pt.toggle_blocks, add_block_button: 'Vazio. Toque para escrever aqui dentro.' },
  file_panel: {
    ...pt.file_panel,
    upload: { ...pt.file_panel.upload, title: 'Do aparelho', file_placeholder: { ...pt.file_panel.upload.file_placeholder, image: 'Escolher imagem', file: 'Escolher arquivo' }, upload_error: 'Não consegui guardar o arquivo.' },
    embed: { ...pt.file_panel.embed, title: 'Link', embed_button: { ...pt.file_panel.embed.embed_button, image: 'Usar esta imagem', file: 'Usar este arquivo' }, url_placeholder: 'Cole o endereço' },
  },
}
const ESPERA = 500
// Os menus / e [[ cabem entre o alto da tela e a barra de escrita, mesmo com o teclado por cima da página
const folga = () => ({ padding: { top: 10, left: 10, right: 10, bottom: 10 + (alturaTeclado() ? alturaTeclado() + 50 : 0) } })
const POSICAO = {
  useFloatingOptions: {
    middleware: [
      offset(10),
      autoPlacement(() => ({ allowedPlacements: ['bottom-start', 'top-start'], ...folga() })),
      shift(folga),
      size(() => ({
        ...folga(),
        apply: ({ elements: { floating }, availableHeight: h, availableWidth: l }) => {
          floating.style.maxHeight = `${Math.max(120, Math.min(h, 420))}px`
          floating.style.maxWidth = `${Math.max(0, l)}px`
        },
      })),
    ],
  },
}
const estreito = matchMedia('(max-width: 767px)')
const toque = matchMedia('(pointer: coarse)')

/** O texto da página. Grava sozinho meio segundo depois de cada mudança e ao sair */
export default function Editor({ id, inicial, marca, curta }: { id: string; inicial: Bloco[] | undefined; marca?: string; curta?: boolean }) {
  const tema = useTemaVisto()
  const editor = useCreateBlockNote(
    {
      schema: esquema,
      dictionary: textos,
      // Conteúdo de uma versão mais nova da Mesa pode ter blocos que esta não conhece
      initialContent: inicial?.length ? (limpos(inicial) as never) : undefined,
      tables: { headers: true, cellBackgroundColor: true, splitCells: true },
      uploadFile: async f => {
        try {
          const url = await guardarAnexo(f, id)
          if (f.size > GRANDE) aviso(`${f.name.slice(0, 40)} ocupa ${tamanho(f.size)} do aparelho.`)
          return { props: { url, name: f.name } }
        } catch (e) {
          aviso(e instanceof ErroAnexo ? e.message : 'Não consegui guardar o arquivo. Veja se há espaço no aparelho.')
          throw e
        }
      },
      resolveFileUrl: enderecoDe,
    },
    [id],
  )
  const pendente = useRef(0)
  const versao = useRef(marca)
  // O texto como estava na última vez que o editor e o banco eram iguais
  const base = useRef<unknown>(inicial ?? [])
  const trazendo = useRef(false)
  const poeTexto = (B: Bloco[]) => {
    const onde = cursor(editor)
    trazendo.current = true
    editor.replaceBlocks(editor.document, limpos(B.length ? B : [{ type: 'paragraph' } as Bloco]) as never)
    trazendo.current = false
    onde()
  }
  const guardar = useRef(async () => {})
  const salvando = useRef(false)
  const tecla = useRef(0)
  guardar.current = async () => {
    if (!pendente.current) return
    clearTimeout(pendente.current)
    pendente.current = 0
    let B = JSON.parse(JSON.stringify(editor.document)) as Bloco[]
    const nome = (i: string) => lojaPaginas.dados?.get(i)?.nome
    salvando.current = true
    try {
      // Outra janela ou outro aparelho mudou a página enquanto a pessoa escrevia: ficam as duas coisas
      const p = await bd.paginas.get(id)
      if (p && p.r?.blocos !== versao.current) {
        const J = juntarTexto(base.current, B, p.blocos ?? [], novoId) as Bloco[]
        if (!igual(J, B)) poeTexto(J)
        B = J
      }
      await gravar([{ tabela: 'paginas', id, campos: { blocos: B, texto: soTexto(B, nome), liga: ligacoes(B) } }])
      versao.current = (await bd.paginas.get(id))?.r?.blocos
      base.current = B
    } catch (e) {
      console.error(e)
      aviso('Não consegui guardar o texto. Veja se há espaço no aparelho.', 'Tentar de novo', () => {
        pendente.current = 1
        return guardar.current()
      })
    }
    salvando.current = false
  }
  useEffect(() => {
    const sai = () => void guardar.current()
    // A mesma página pode ter mudado em outra janela enquanto esta estava parada
    const volta = async () => {
      if (document.hidden) return sai()
      if (pendente.current) return
      const p = await bd.paginas.get(id)
      if (p && !pendente.current && p.r?.blocos !== versao.current) {
        versao.current = p.r?.blocos
        base.current = p.blocos ?? []
        poeTexto((p.blocos ?? []) as Bloco[])
      }
    }
    // Vai chegar uma mudança de outro aparelho: guarda o que foi digitado e, se for nesta página, espera a pessoa parar
    const espera = async (P: string[]) => {
      for (let i = 0; P.includes(id) && Date.now() - tecla.current < 2500 && i < 60; i++) await new Promise(r => setTimeout(r, 500))
      await guardar.current()
    }
    antesDeJuntar.add(espera)
    const chega = aoGravar(A => !salvando.current && A.some(a => a.tabela === 'paginas' && a.id === id && a.novo) && void volta())
    const anexo = async (e: Event) => {
      const url = PREFIXO + (e as CustomEvent<string>).detail
      const src = await enderecoDe(url)
      for (const b of editor.domElement?.querySelectorAll<HTMLElement>('[data-url]') ?? []) if (b.dataset.url === url) b.querySelector('img')?.setAttribute('src', src)
    }
    addEventListener('mesa-anexo', anexo)
    document.addEventListener('visibilitychange', volta)
    addEventListener('pagehide', sai)
    addEventListener('focus', volta)
    return () => {
      antesDeJuntar.delete(espera)
      chega()
      removeEventListener('mesa-anexo', anexo)
      document.removeEventListener('visibilitychange', volta)
      removeEventListener('pagehide', sai)
      removeEventListener('focus', volta)
      sai()
    }
  }, [id, editor])

  const itens = async (q: string) => {
    const L: DefaultReactSuggestionItem[] = getDefaultReactSlashMenuItems(editor).filter(i => !['heading_4', 'heading_5', 'heading_6', 'toggle_heading', 'toggle_heading_2', 'toggle_heading_3', 'page_break', 'emoji'].includes((i as { key?: string }).key ?? ''))
    const k = L.findIndex(i => i.title === textos.slash_menu.quote.title)
    L.splice(k + 1, 0, { title: 'Destaque', subtext: 'Dica, informação, meta ou cuidado', aliases: ['aviso', 'callout', 'caixa', 'dica'], group: L[k]?.group, icon: <Megaphone size={18} />, onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: 'aviso' }) })
    L.push({ title: 'Ligar a uma página', subtext: 'Ou digite [[ no meio do texto', aliases: ['link', 'pagina', 'backlink'], group: 'Mesa', icon: <Link2 size={18} />, onItemClick: () => editor.getExtension(SuggestionMenu)?.openSuggestionMenu('[[', { deleteTriggerCharacter: true }) })
    L.push({ title: 'Página dentro desta', subtext: 'Cria uma subpágina e põe o link aqui', aliases: ['subpagina', 'nova'], group: 'Mesa', icon: <FilePlus2 size={18} />, onItemClick: () => void criarELigar('', id) })
    return filterSuggestionItems(L, q)
  }
  const poeLink = (p: { id: string; nome: string }) => {
    editor.insertInlineContent([{ type: 'pagina', props: { id: p.id, nome: p.nome } }, ' '])
  }
  const criarELigar = async (nome: string, pai?: string) => {
    const leva = daqui()
    try {
      const n = await novaPagina({ nome, pai })
      poeLink({ id: n, nome })
      if (!nome) {
        pendente.current ||= 1
        await guardar.current()
        leva(abre(n))
      }
    } catch (e) {
      console.error(e)
      aviso('Não consegui criar a página. Tente de novo.')
    }
  }
  const paginas = async (busca: string): Promise<DefaultReactSuggestionItem[]> => {
    const q = plano(busca.replace(/\]+$/, '').trim())
    const P = lojaPaginas.dados
    const L = [...(P?.values() ?? [])].filter(p => !p.lixo && !p.modelo && p.id !== id && plano(p.nome).includes(q)).sort((a, b) => Number(plano(b.nome).startsWith(q)) - Number(plano(a.nome).startsWith(q)) || b.mod - a.mod)
    const nome = busca.replace(/\]+$/, '').trim()
    return [
      ...L.slice(0, 9).map(p => ({ title: nomeDe(p), subtext: caminho(P!, p.id).map(nomeDe).join(' / ') || undefined, icon: <IconePagina p={p} />, onItemClick: () => poeLink(p) })),
      ...(nome && !L.some(p => plano(p.nome) === q) ? [{ title: `Criar “${nome}”`, icon: <Plus size={18} />, onItemClick: () => void criarELigar(nome) }] : []),
    ]
  }

  return (
    <div
      className="editor"
      data-curta={curta || undefined}
      onClickCapture={async e => {
        // Tocar no nome de um PDF abre o arquivo
        const alvo = (e.target as HTMLElement).closest?.('.bn-file-name-with-icon')
        const bloco = alvo && editor.getBlock(alvo.closest('[data-id]')?.getAttribute('data-id') ?? '')
        const url = (bloco?.props as { url?: string } | undefined)?.url
        if (!url) return
        const u = await enderecoDe(url)
        if (!u) return aviso('O arquivo não está neste aparelho.')
        const pdf = /\.pdf$/i.test(String((bloco!.props as { name?: string }).name))
        const a = Object.assign(document.createElement('a'), { href: u, target: '_blank', rel: 'noopener', ...(url.startsWith(PREFIXO) && !pdf ? { download: (bloco!.props as { name?: string }).name || 'arquivo' } : {}) })
        document.body.append(a)
        a.click()
        a.remove()
      }}
    >
      <BlockNoteView
        editor={editor}
        theme={tema}
        slashMenu={false}
        emojiPicker={false}
        sideMenu={!estreito.matches && !toque.matches}
        onChange={() => {
          if (trazendo.current) return
          tecla.current = Date.now()
          clearTimeout(pendente.current)
          pendente.current = window.setTimeout(() => guardar.current(), ESPERA)
        }}
      >
        <SuggestionMenuController triggerCharacter="/" getItems={itens} floatingUIOptions={POSICAO} />
        <SuggestionMenuController triggerCharacter="[[" getItems={paginas} floatingUIOptions={POSICAO} />
      </BlockNoteView>
      {toque.matches && <Ferramentas editor={editor} />}
    </div>
  )
}
/** Guarda em que letra o cursor está e devolve como voltar para lá */
function cursor(editor: MeuEditor): () => void {
  if (!editor.isFocused()) return () => {}
  const b = editor.getTextCursorPosition().block.id
  const t = editor._tiptapEditor
  const n = t.state.selection.$anchor.parentOffset
  return () => {
    if (!editor.getBlock(b)) return
    editor.setTextCursorPosition(b, 'start')
    const { anchor, $anchor } = t.state.selection
    t.commands.setTextSelection(anchor + Math.min(n, $anchor.parent.content.size))
  }
}
/** Tira o que esta versão não sabe mostrar, para a página abrir mesmo assim */
function limpos(L: Bloco[]): Bloco[] {
  const tipos = new Set(Object.keys(esquema.blockSpecs))
  return L.map(b => ({ ...b, ...(b.type && !tipos.has(b.type) ? { type: 'paragraph', props: {}, content: Array.isArray(b.content) ? b.content : [] } : {}), ...(b.children ? { children: limpos(b.children) } : {}) }))
}

/** No toque, os comandos ficam em uma barra logo acima do teclado */
function Ferramentas({ editor }: { editor: MeuEditor }) {
  const [em, poe] = useState(false)
  useEffect(() => {
    const e = editor.domElement
    if (!e) return
    const v = () => setTimeout(() => poe(editor.isFocused()))
    e.addEventListener('focusin', v)
    e.addEventListener('focusout', v)
    return () => {
      e.removeEventListener('focusin', v)
      e.removeEventListener('focusout', v)
    }
  }, [editor])
  if (!em) return null
  const bloco = () => editor.getTextCursorPosition().block
  const vira = (type: 'heading' | 'bulletListItem' | 'checkListItem') => editor.updateBlock(bloco(), bloco().type === type ? { type: 'paragraph' } : type === 'heading' ? { type, props: { level: 2 } } : { type })
  const menu = (t: string) => editor.getExtension(SuggestionMenu)?.openSuggestionMenu(t, { deleteTriggerCharacter: true })
  const B: [string, typeof Plus, () => unknown][] = [
    ['Blocos', Plus, () => menu('/')],
    ['Título', Heading2, () => vira('heading')],
    ['Lista', List, () => vira('bulletListItem')],
    ['Lista para marcar', ListChecks, () => vira('checkListItem')],
    ['Negrito', Bold, () => editor.toggleStyles({ bold: true })],
    ['Para dentro', IndentIncrease, () => editor.canNestBlock() && editor.nestBlock()],
    ['Para fora', IndentDecrease, () => editor.canUnnestBlock() && editor.unnestBlock()],
    ['Ligar a uma página', Link2, () => menu('[[')],
    ['Arquivo ou PDF', Paperclip, () => editor.insertBlocks([{ type: 'file' }], bloco(), 'after')],
    ['Desfazer', Undo2, () => editor.undo()],
  ]
  return (
    <div role="toolbar" aria-label="Escrita" className="fixed inset-x-0 bottom-(--teclado) z-20 flex gap-0.5 overflow-x-auto border-t border-linha bg-papel px-1 pb-[env(safe-area-inset-bottom)] in-data-teclado:pb-0">
      {B.map(([nome, I, faz]) => (
        <button key={nome} type="button" aria-label={nome} title={nome} onPointerDown={e => e.preventDefault()} onMouseDown={e => e.preventDefault()} onClick={() => faz()} className="grid h-16 min-w-11 flex-1 in-data-teclado:h-12 place-items-center rounded-lg text-ink active:bg-forte">
          <I size={21} aria-hidden />
        </button>
      ))}
    </div>
  )
}

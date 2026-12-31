import { FileDown } from 'lucide-react'
import { useFechado } from '../../app/tranca'
import { Trancado } from '../nucleo/Trancado'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { ir } from '../../app/rota'
import { bd } from '../../dados/banco'
import { restaurarDoLixo } from '../../dados/lixeira'
import { usePaginas } from '../../dados/vivo'
import { fazer } from '../../app/avisos'
import { Bloco as Parte, Botao } from '../../ui/ui'
import { abre, caminho, filhas, nomeDe } from './arvore'
import { IconePagina } from './Arvore'
import { paraMarkdown, soTexto, type Bloco } from './markdown'
import { ItemMenu, Topo } from './Topo'
import { baixar } from '../planilhas/exportar'

const Editor = lazy(() => import('./Editor'))
const Planilha = lazy(() => import('../planilhas/Planilha'))
/** Baixa o editor antes de precisar dele, com o app parado */
export const adiantarEditor = () => void import('./Editor').catch(() => {})

export function Pagina({ id }: { id: string }) {
  const P = usePaginas()
  const p = P?.get(id)
  const fechada = useFechado(p?.modulo)
  useEffect(() => {
    if (p) document.title = `${nomeDe(p)}, Mesa`
  }, [p?.nome])
  if (!P) return null
  if (!p)
    return (
      <>
        <h1 className="mb-3 text-3xl font-extrabold">Esta página não existe mais</h1>
        <Botao onClick={() => ir('paginas')}>Ver todas as páginas</Botao>
      </>
    )
  if (p.modulo && fechada) return <Trancado nome={nomeDe(p)} />
  if (p.lixo)
    return (
      <>
        <h1 className="mb-3 text-3xl font-extrabold">{nomeDe(p)}</h1>
        <p className="mb-4">Está na lixeira.</p>
        <Botao jeito="cheio" onClick={async () => fazer(restaurarDoLixo({ tabela: 'paginas', o: (await bd.paginas.get(id))!, nome: '', que: '' }), 'Página restaurada.')}>
          Restaurar
        </Botao>
      </>
    )
  return (
    <Suspense fallback={<Topo p={p} P={P} />}>
      {p.tipo === 'planilha' ? <Planilha key={id} p={p} P={P} /> : <Texto key={id} p={p} P={P} />}
      <Dentro p={p} P={P} />
    </Suspense>
  )
}

type Props = { p: NonNullable<ReturnType<NonNullable<ReturnType<typeof usePaginas>>['get']>>; P: NonNullable<ReturnType<typeof usePaginas>> }
function Texto({ p, P }: Props) {
  const [c, poe] = useState<{ blocos?: Bloco[]; marca?: string } | null>(null)
  useEffect(() => {
    let vale = true
    bd.paginas.get(p.id).then(x => vale && poe({ blocos: x?.blocos as Bloco[] | undefined, marca: x?.r?.blocos }))
    return () => void (vale = false)
  }, [p.id])
  return (
    <div className="mx-auto max-w-[800px]">
      <Topo
        p={p}
        P={P}
        mais={fechar => (
          <ItemMenu
            icone={<FileDown size={20} aria-hidden />}
            faz={async () => {
              fechar()
              const x = await bd.paginas.get(p.id)
              baixar(new Blob([`# ${nomeDe(p)}\n\n${paraMarkdown(x?.blocos as Bloco[], i => P.get(i)?.nome)}`], { type: 'text/markdown' }), nomeDe(p) + '.md')
            }}
          >
            Baixar em Markdown
          </ItemMenu>
        )}
      />
      {c && <Editor id={p.id} inicial={c.blocos} marca={c.marca} curta={!!filhas(P, p.modulo).get(p.id)?.length && !soTexto((c.blocos ?? []) as Bloco[]).trim()} />}
    </div>
  )
}

/** Subpáginas e páginas que apontam para esta */
function Dentro({ p, P }: Props) {
  const F = useMemo(() => filhas(P, p.modulo).get(p.id) ?? [], [P, p.id])
  const citam = useMemo(() => [...P.values()].filter(x => !x.lixo && !x.modelo && x.id !== p.id && x.liga?.includes(p.id)).sort((a, b) => b.mod - a.mod), [P, p.id])
  if (!F.length && !citam.length) return null
  const lista = (L: typeof F, onde: boolean) => (
    <ul>
      {L.map(x => (
        <li key={x.id}>
          <a href={'#/' + abre(x.id)} className="-mx-2 flex min-h-12 items-center gap-2.5 rounded-xl px-2 hover:bg-suave">
            <IconePagina p={x} size={20} />
            <span className="min-w-0 truncate font-medium">{nomeDe(x)}</span>
            {onde && x.pai && <span className="min-w-0 truncate text-[14.5px] text-ink2">em {nomeDe(caminho(P, x.id).at(-1))}</span>}
          </a>
        </li>
      ))}
    </ul>
  )
  return (
    <div className={`mt-10 border-t border-linha pt-5 ${p.tipo === 'texto' ? 'mx-auto max-w-[800px]' : ''}`}>
      {F.length > 0 && <Parte titulo="Páginas dentro desta">{lista(F, false)}</Parte>}
      {citam.length > 0 && <Parte titulo="Citada em">{lista(citam, true)}</Parte>}
    </div>
  )
}

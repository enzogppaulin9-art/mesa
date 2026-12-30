import { LayoutTemplate, Plus, Star, Upload } from 'lucide-react'
import { useMemo } from 'react'
import { Cabeca } from '../../app/Cabeca'
import { ir } from '../../app/rota'
import { momento } from '../../dados/datas'
import { usePaginas, type Ficha } from '../../dados/vivo'
import { Bloco, Botao, Lista, Nada } from '../../ui/ui'
import { abre, caminho, naOrdem, nomeDe, tagsDe } from './arvore'
import { Arvore, IconePagina } from './Arvore'
import { novaAqui } from './Nova'

/** Todas as páginas e planilhas: favoritas, a árvore, etiquetas e modelos */
export function Paginas({ arg }: { arg: string }) {
  const P = usePaginas()
  const L = useMemo(() => [...(P?.values() ?? [])].filter(p => !p.lixo), [P])
  if (!P) return null
  let tag = ''
  try {
    if (arg.startsWith('tag-')) tag = decodeURIComponent(arg.slice(4))
  } catch {}
  const boas = L.filter(p => !p.modelo && !p.modulo)
  const fav = boas.filter(p => p.fav).sort(naOrdem)
  const modelos = L.filter(p => p.modelo)
  const T = tagsDe(P)
  const item = (p: Ficha, detalhe?: string) => (
    <li key={p.id}>
      <a href={'#/' + abre(p.id)} className="-mx-2 flex min-h-13 items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-suave">
        <IconePagina p={p} size={20} />
        <span className="min-w-0">
          <span className="block truncate font-medium">{nomeDe(p)}</span>
          {detalhe && <span className="block truncate text-[14.5px] text-ink2">{detalhe}</span>}
        </span>
      </a>
    </li>
  )
  const onde = (p: Ficha) => caminho(P, p.id).map(nomeDe).join(' / ')
  const criar = (
    <Botao jeito="cheio" onClick={() => novaAqui()}>
      <Plus size={19} aria-hidden /> Nova
    </Botao>
  )
  if (tag)
    return (
      <>
        <Cabeca titulo={'#' + tag} />
        <p className="mb-3">
          <a href="#/paginas" className="font-semibold text-tinta underline underline-offset-4">
            Todas as páginas
          </a>
        </p>
        <Lista L={boas.filter(p => p.tags?.includes(tag)).sort((a, b) => b.mod - a.mod)} item={p => item(p, onde(p))} />
      </>
    )
  return (
    <>
      <Cabeca titulo="Páginas">{criar}</Cabeca>
      {!boas.length ? (
        <div className="max-w-2xl">
          <p>Aqui ficam seus textos e planilhas. Uma página pode ter outras dentro dela, em quantos níveis quiser.</p>
          <p className="mt-4 flex flex-wrap gap-2">
            <Botao onClick={() => novaAqui()}>
              <LayoutTemplate size={18} aria-hidden /> Começar de um modelo
            </Botao>
            <Botao onClick={() => ir('importar')}>
              <Upload size={18} aria-hidden /> Importar
            </Botao>
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div>
            {fav.length > 0 && (
              <Bloco titulo="Favoritas">
                <ul className="flex flex-wrap gap-2">
                  {fav.map(p => (
                    <li key={p.id} className="max-w-full">
                      <a href={'#/' + abre(p.id)} className="flex min-h-11 items-center gap-2 rounded-xl bg-suave px-3 font-medium hover:bg-forte">
                        <Star size={16} aria-hidden className="flex-none fill-(--m5) text-(--m5)" />
                        <span className="truncate">{nomeDe(p)}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </Bloco>
            )}
            <Bloco
              titulo="Todas"
              acao={
                <Botao onClick={() => ir('importar')}>
                  <Upload size={18} aria-hidden /> Importar
                </Botao>
              }
            >
              <Arvore P={P} alta />
            </Bloco>
          </div>
          <div>
            <Bloco titulo="Mudadas há pouco">
              <ul>{[...boas].sort((a, b) => b.mod - a.mod).slice(0, 6).map(p => item(p, [onde(p), momento(p.mod)].filter(Boolean).join(', ')))}</ul>
            </Bloco>
            {T.length > 0 && (
              <Bloco titulo="Etiquetas">
                <ul className="flex flex-wrap gap-2">
                  {T.slice(0, 60).map(([t, n]) => (
                    <li key={t}>
                      <a href={'#/paginas/tag-' + encodeURIComponent(t)} className="flex min-h-10 max-w-full items-center wrap-anywhere gap-1.5 rounded-xl bg-suave px-3 hover:bg-forte">
                        #{t} <span className="text-[14.5px] text-ink2">{n}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </Bloco>
            )}
            <Bloco titulo="Modelos">{modelos.length ? <ul>{modelos.map(p => item(p))}</ul> : <Nada>Em qualquer página, abra as opções e toque em Guardar como modelo.</Nada>}</Bloco>
          </div>
        </div>
      )}
    </>
  )
}

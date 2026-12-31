import { ArrowDown, ArrowUp, Copy, CornerUpRight, Ellipsis, Files, LayoutTemplate, Plus, Star, Tag, Trash2, X } from 'lucide-react'
import { COM_PLANILHAS, ICONE_MODULO, NOMES_MODULO } from '../nucleo/telas'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { aviso, fazer } from '../../app/avisos'
import { daqui, ir } from '../../app/rota'
import { fechado } from '../../app/tranca'
import type { Modulo } from '../../dados/esquema'
import { mudar } from '../../dados/gravar'
import { excluirPagina, excluirPlanilhas } from '../../dados/lixeira'
import type { Ficha } from '../../dados/vivo'
import { plano, quantos } from '../../motor/texto'
import { Dialogo, Lista, Nada, SoIcone } from '../../ui/ui'
import { abre, caminho, copiar, deFabrica, deslocar, destinos, filhas, limpaTag, mover, nomeDe, tagsDe, type Todas } from './arvore'
import { IconePagina } from './Arvore'
import { novaAqui } from './Nova'

export const ItemMenu = ({ icone, children, faz, risco, desligado }: { icone: ReactNode; children: ReactNode; faz: () => void; risco?: boolean; desligado?: boolean }) => (
  <li>
    <button type="button" disabled={desligado} onClick={faz} className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-suave disabled:opacity-40 ${risco ? 'text-alerta' : ''}`}>
      {icone}
      {children}
    </button>
  </li>
)

/** O alto de uma página ou planilha: caminho, nome, etiquetas e o que dá para fazer com ela */
export function Topo({ p, P, mais }: { p: Ficha; P: Todas; mais?: (fechar: () => void) => ReactNode }) {
  const [menu, poeMenu] = useState(false)
  const [move, poeMove] = useState(false)
  const [tag, poeTag] = useState(false)
  const C = caminho(P, p.id)
  // As planilhas que vêm com um módulo ficam onde estão; as que a pessoa pôs lá são dela
  const fixa = deFabrica(p.id)
  const volta = p.modulo ? p.modulo + (fixa ? '' : '/planilhas') : 'paginas'
  return (
    <header className="mb-4">
      <div className="flex min-h-11 items-center gap-1">
        <nav aria-label="Caminho" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto text-[15px] whitespace-nowrap text-ink2">
          <a href={'#/' + volta} className="rounded-lg px-1.5 py-2 hover:bg-suave hover:text-ink">
            {p.modulo ? NOMES_MODULO[p.modulo] : 'Páginas'}
          </a>
          {C.map(x => (
            <span key={x.id} className="flex items-center gap-1">
              <span aria-hidden>/</span>
              <a href={'#/' + abre(x.id)} className="max-w-[180px] truncate rounded-lg px-1.5 py-2 hover:bg-suave hover:text-ink">
                {nomeDe(x)}
              </a>
            </span>
          ))}
        </nav>
        <SoIcone rotulo={p.fav ? 'Tirar das favoritas' : 'Pôr nas favoritas'} aria-pressed={!!p.fav} onClick={() => fazer(mudar('paginas', p.id, { fav: p.fav ? undefined : true }))}>
          <Star size={21} aria-hidden className={p.fav ? 'fill-(--m5) text-(--m5)' : ''} />
        </SoIcone>
        <SoIcone rotulo="Mais opções" onClick={() => poeMenu(true)}>
          <Ellipsis size={22} aria-hidden />
        </SoIcone>
      </div>
      <Nome p={p} />
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {p.modelo && <span className="rounded-lg bg-marca px-2 py-0.5 text-[15px] font-semibold">Modelo</span>}
        {p.tags?.map(t => (
          <a key={t} href={'#/paginas/tag-' + encodeURIComponent(t)} className="rounded-lg bg-suave px-2 py-0.5 text-[15px] hover:bg-forte">
            #{t}
          </a>
        ))}
        <button type="button" onClick={() => poeTag(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-1.5 text-[15px] text-ink2 hover:bg-suave hover:text-ink">
          <Tag size={16} aria-hidden /> {p.tags?.length ? 'Mudar etiquetas' : 'Etiqueta'}
        </button>
      </div>
      {menu && (
        <Dialogo titulo={nomeDe(p).slice(0, 60)} aoFechar={() => poeMenu(false)}>
          <ul className="-mx-2">
            {mais?.(() => poeMenu(false))}
            {!p.modelo && !fixa && (
              <>
                <ItemMenu icone={<Plus size={20} aria-hidden />} faz={() => (poeMenu(false), novaAqui(p.id))}>
                  Nova página dentro desta
                </ItemMenu>
                <ItemMenu icone={<CornerUpRight size={20} aria-hidden />} faz={() => (poeMenu(false), poeMove(true))}>
                  Mover para outro lugar
                </ItemMenu>
                <ItemMenu icone={<ArrowUp size={20} aria-hidden />} faz={() => void (deslocar(P, p.id, -1) ? 0 : aviso('Já é a primeira deste nível.'))}>
                  Subir na lista
                </ItemMenu>
                <ItemMenu icone={<ArrowDown size={20} aria-hidden />} faz={() => void (deslocar(P, p.id, 1) ? 0 : aviso('Já é a última deste nível.'))}>
                  Descer na lista
                </ItemMenu>
              </>
            )}
            <ItemMenu
              icone={<Copy size={20} aria-hidden />}
              faz={async () => {
                poeMenu(false)
                const leva = daqui()
                try {
                  leva(abre(await copiar(p.id, { nome: p.modelo ? p.nome : `${nomeDe(p)} (cópia)`.slice(0, 200), pai: p.modelo ? undefined : p.pai })))
                } catch (e) {
                  console.error(e)
                  aviso('Não consegui copiar. Tente de novo.')
                }
              }}
            >
              {p.modelo ? 'Criar página com este modelo' : 'Duplicar'}
            </ItemMenu>
            {!p.modelo && !p.modulo && (
              <ItemMenu
                icone={<LayoutTemplate size={20} aria-hidden />}
                faz={async () => {
                  poeMenu(false)
                  try {
                    const id = await copiar(p.id, { modelo: true })
                    aviso('Modelo guardado. Ele aparece em Nova página.', 'Abrir', () => ir(abre(id)))
                  } catch (e) {
                    console.error(e)
                    aviso('Não consegui guardar o modelo. Tente de novo.')
                  }
                }}
              >
                Guardar como modelo
              </ItemMenu>
            )}
            {!fixa && (
              <ItemMenu
                risco
                icone={<Trash2 size={20} aria-hidden />}
                faz={async () => {
                  poeMenu(false)
                  // Dentro de Dinheiro ou de Músicas não sobra a página vazia que juntava as abas, e a volta é para as planilhas de lá
                  if (p.modulo && p.tipo === 'planilha') return void ((await fazer(excluirPlanilhas([p.id]), `${nomeDe(p)} foi para a Lixeira.`)) && ir(volta))
                  const n = (F => (function anda(i: string): number {
                    return (F.get(i) ?? []).reduce((s, x) => s + 1 + anda(x.id), 0)
                  })(p.id))(filhas(P, p.modulo))
                  if (await fazer(excluirPagina(p.id), n ? `Na lixeira, com ${quantos(n, 'página', 'páginas')} dentro.` : 'Na lixeira por 30 dias.')) ir(C.length ? abre(C.at(-1)!.id) : volta)
                }}
              >
                Excluir
              </ItemMenu>
            )}
            {fixa && <li className="px-3 py-2 text-[15px] text-ink2">Esta planilha vem com a Mesa, então ela não se exclui. As linhas, sim: abra uma e toque em Excluir.</li>}
          </ul>
        </Dialogo>
      )}
      {move && <Mover p={p} P={P} aoFechar={() => poeMove(false)} />}
      {tag && <Tags p={p} P={P} aoFechar={() => poeTag(false)} />}
    </header>
  )
}

function Nome({ p }: { p: Ficha }) {
  const [s, poe] = useState<string | null>(null)
  const r = useRef<HTMLTextAreaElement>(null)
  const guardado = useRef(p)
  guardado.current = p
  const texto = useRef<string | null>(null)
  texto.current = s
  const sai = () => {
    if (texto.current === null) return
    const n = texto.current.replace(/\s+/g, ' ').trim().slice(0, 200)
    if (n !== guardado.current.nome) fazer(mudar('paginas', guardado.current.id, { nome: n }))
    poe(null)
  }
  // Página nova, sem nome: já começa por ele. Sair da tela também guarda
  useEffect(() => {
    if (!p.nome) r.current?.focus()
    const some = () => document.hidden && sai()
    document.addEventListener('visibilitychange', some)
    return () => {
      document.removeEventListener('visibilitychange', some)
      sai()
    }
  }, [p.id])
  return (
    <textarea
      ref={r}
      rows={1}
      aria-label="Nome da página"
      placeholder="Sem nome"
      maxLength={200}
      value={s ?? p.nome}
      onChange={e => poe(e.target.value.replace(/\n/g, ' '))}
      onBlur={sai}
      onKeyDown={e => {
        if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
        e.preventDefault()
        e.currentTarget.blur()
        document.querySelector<HTMLElement>('.editor [contenteditable=true]')?.focus()
      }}
      className="field-sizing-content block w-full resize-none rounded-lg bg-transparent font-tit text-[clamp(27px,3.4vw,38px)]! leading-[1.15] font-extrabold outline-none focus-visible:outline-none"
    />
  )
}

export function Mover({ p, P, aoFechar }: { p: Ficha; P: Todas; aoFechar: () => void }) {
  const [q, poeQ] = useState('')
  const D = useMemo(() => destinos(P, p.id).filter(x => plano([...caminho(P, x.id), x].map(nomeDe).join(' ')).includes(plano(q.trim()))).sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), 'pt-BR')), [P, q])
  const vai = async (pai?: string, m?: Modulo) => {
    if (await fazer(mover(p.id, pai, m), `Agora está em ${m ? NOMES_MODULO[m] : pai ? nomeDe(P.get(pai)) : 'Páginas'}.`)) aoFechar()
  }
  const lugar = 'flex min-h-12 w-full items-center gap-2.5 rounded-xl px-3 text-left font-semibold hover:bg-suave'
  return (
    <Dialogo titulo="Mover para" aoFechar={aoFechar}>
      <input data-foco className="campo mb-2" aria-label="Procurar página" placeholder="Procurar página" value={q} onChange={e => poeQ(e.target.value)} />
      {!q && (p.pai || p.modulo) && (
        <button type="button" onClick={() => vai()} className={lugar}>
          <Files size={19} aria-hidden className="flex-none text-tinta" /> {p.modulo ? 'Páginas' : 'Começo da árvore'}
        </button>
      )}
      {!q &&
        COM_PLANILHAS.filter(m => (p.modulo !== m || p.pai) && !fechado(m)).map(m => {
          const I = ICONE_MODULO[m]
          return (
            <button key={m} type="button" onClick={() => vai(undefined, m)} className={lugar}>
              <I size={19} aria-hidden className="flex-none text-tinta" /> {NOMES_MODULO[m]}
            </button>
          )
        })}
      <Lista
        key={q}
        L={D}
        item={x => (
          <li key={x.id}>
            <button type="button" onClick={() => vai(x.id)} className="flex min-h-12 w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-left hover:bg-suave">
              <IconePagina p={x} />
              <span className="min-w-0">
                <span className="block truncate">{nomeDe(x)}</span>
                {x.pai && <span className="block truncate text-[14px] text-ink2">{caminho(P, x.id).map(nomeDe).join(' / ')}</span>}
              </span>
            </button>
          </li>
        )}
      />
      {!D.length && <Nada>Nenhuma página com esse nome.</Nada>}
    </Dialogo>
  )
}

function Tags({ p, P, aoFechar }: { p: Ficha; P: Todas; aoFechar: () => void }) {
  const [q, poeQ] = useState('')
  const T = p.tags ?? []
  const poe = (L: string[]) => fazer(mudar('paginas', p.id, { tags: L.length ? L.slice(0, 30) : undefined }))
  const nova = limpaTag(q)
  const outras = tagsDe(P).filter(([t]) => !T.includes(t) && plano(t).includes(plano(nova)))
  return (
    <Dialogo titulo="Etiquetas" aoFechar={aoFechar}>
      <form
        className="flex gap-2"
        onSubmit={e => {
          e.preventDefault()
          if (nova && !T.includes(nova)) poe([...T, nova])
          poeQ('')
        }}
      >
        <input data-foco className="campo" aria-label="Nova etiqueta" placeholder="Escreva e toque em Pôr" maxLength={41} value={q} onChange={e => poeQ(e.target.value)} />
        <button type="submit" className="min-h-11 flex-none rounded-xl bg-acento px-4 font-semibold text-sobre">
          Pôr
        </button>
      </form>
      {T.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {T.map(t => (
            <li key={t}>
              <button type="button" aria-label={`Tirar ${t}`} onClick={() => poe(T.filter(x => x !== t))} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-forte px-3 font-semibold">
                #{t} <X size={16} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {outras.length > 0 && (
        <>
          <h3 className="mt-4 mb-1.5 font-sans text-[15px] font-bold">Já usadas</h3>
          <ul className="flex flex-wrap gap-2">
            {outras.slice(0, 40).map(([t]) => (
              <li key={t}>
                <button type="button" onClick={() => (poe([...T, t]), poeQ(''))} className="min-h-10 rounded-xl bg-suave px-3 hover:bg-forte">
                  #{t}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialogo>
  )
}

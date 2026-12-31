import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ClipboardPaste, Dices, ExternalLink, Plus, RefreshCw } from 'lucide-react'
import { useDeferredValue, useMemo, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { leConf, poeConf } from '../../dados/banco'
import { dataCompleta } from '../../dados/datas'
import type { Linha, Valor } from '../../dados/esquema'
import { excluir, gravar } from '../../dados/gravar'
import { plano, quantos } from '../../motor/texto'
import { Botao, CARTAO, Dialogo, Lista, Nada, Ponto, Rotulo, SoIcone } from '../../ui/ui'
import { useLinhas, useModulo, useOpcoes } from '../nucleo/ganchos'
import { celulas, novaLinhaDe, textoDe } from '../nucleo/modulo'
import { DoModulo, DuasPartes } from '../nucleo/DoModulo'
import { Fichas } from '../nucleo/pecas'
import { GRAUS, haQuanto, juntarLista, lerLista, praticar, semTocar, sortear } from './lista'

type Ordem = 'parada' | 'nome' | 'nivel' | 'bh'
interface Sessao {
  dia: string
  ids: string[]
}
const compara = (a: Linha, b: Linha) => textoDe(a.v.titulo).localeCompare(textoDe(b.v.titulo), 'pt-BR', { numeric: true })

export const Musicas = ({ arg }: { arg: string }) => (arg === 'planilhas' ? <DoModulo m="musicas" /> : <Repertorio arg={arg} />)
function Repertorio({ arg }: { arg: string }) {
  const hoje = useHoje()
  const pronto = useModulo('musicas')
  const L = useLinhas('m-musicas')
  const niveis = useOpcoes('m-musicas', 'nivel')
  const bhs = useOpcoes('m-musicas', 'bh')
  const [q, poeQ] = useState('')
  const [nivel, poeNivel] = useState<string | undefined>()
  const [bh, poeBh] = useState<string | undefined>()
  const [ordem, poeOrdem] = useState<Ordem>('parada')
  const [aberta, abre] = useState<string | 'nova' | null>(null)
  const [cola, poeCola] = useState(false)
  const [sorteia, poeSorteia] = useState(false)
  const sessao = useLiveQuery(async () => (await leConf<Sessao | null>('sessao-musicas')) ?? null, [])
  const busca = plano(useDeferredValue(q)).trim()
  const V = useMemo(() => {
    const pos = (O: { id: string }[], v: Valor | undefined) => (O.findIndex(o => o.id === v) + 1 || 99)
    return (L ?? [])
      .filter(l => (!nivel || l.v.nivel === nivel) && (!bh || l.v.bh === bh) && (!busca || plano([l.v.titulo, l.v.artista, l.v.tom, l.v.graus].map(textoDe).join(' ')).includes(busca)))
      .sort((a, b) => {
        const d = ordem === 'nome' ? 0 : ordem === 'nivel' ? pos(niveis, a.v.nivel) - pos(niveis, b.v.nivel) : ordem === 'bh' ? pos(bhs, a.v.bh) - pos(bhs, b.v.bh) : textoDe(a.v.ultima) < textoDe(b.v.ultima) ? -1 : textoDe(a.v.ultima) > textoDe(b.v.ultima) ? 1 : 0
        return d || compara(a, b)
      })
  }, [L, nivel, bh, busca, ordem, niveis, bhs])
  if (!pronto || !L || sessao === undefined) return <Cabeca titulo="Músicas" />
  const por = new Map(L.map(l => [l.id, l]))
  const S = sessao?.dia === hoje ? sessao.ids.flatMap(id => por.get(id) ?? []) : []
  const toca = (l: Linha) => fazer(gravar(praticar(l, hoje)), `${textoDe(l.v.titulo) || 'Música'} praticada hoje.`)
  const tocada = (l: Linha) => l.v.ultima === hoje
  const troca = (l: Linha) => {
    const fora = new Set(sessao!.ids)
    // Troca por outra do mesmo nível e da mesma base, quando houver
    const O = L.filter(x => !fora.has(x.id))
    const N = sortear(O.filter(x => x.v.nivel === l.v.nivel && x.v.bh === l.v.bh), 1, hoje)[0] ?? sortear(O, 1, hoje)[0]
    if (N) poeConf('sessao-musicas', { ...sessao, ids: sessao!.ids.map(id => (id === l.id ? N.id : id)) })
  }
  const id = aberta ?? (arg || null)
  const naMao = id && id !== 'nova' ? por.get(id) : undefined
  return (
    <>
      <Cabeca titulo="Músicas" sobre={L.length ? quantos(L.length, 'música no repertório', 'músicas no repertório') : undefined} />
      <DuasPartes m="musicas" em="tela" />
      <div className="max-w-3xl">
        <div className="mb-4 flex flex-wrap gap-2">
          {L.length > 0 && (
            <Botao jeito="cheio" onClick={() => poeSorteia(true)}>
              <Dices size={18} aria-hidden />
              <span>
                Sortear<span className="max-sm:sr-only"> o que tocar</span>
              </span>
            </Botao>
          )}
          <Botao jeito={L.length ? 'leve' : 'cheio'} onClick={() => abre('nova')}>
            <Plus size={18} aria-hidden /> Música
          </Botao>
          <Botao onClick={() => poeCola(true)}>
            <ClipboardPaste size={18} aria-hidden /> Colar lista
          </Botao>
        </div>
        {S.length > 0 && (
          <section className="vidro mb-4 px-4 pt-2 pb-2">
            <header className="flex min-h-11 items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Sessão de hoje</h2>
              <Botao jeito="texto" onClick={() => poeConf('sessao-musicas', null)}>
                Limpar
              </Botao>
            </header>
            <ol>
              {S.map(l => (
                <li key={l.id} className="flex items-center gap-1 border-b border-linha py-1 last:border-0">
                  <button type="button" onClick={() => abre(l.id)} className="min-h-12 min-w-0 flex-1 text-left">
                    <span className={`block font-semibold wrap-anywhere ${tocada(l) ? 'text-ink2 line-through' : ''}`}>{textoDe(l.v.titulo) || 'Sem nome'}</span>
                    <span className="block text-[14.5px] text-ink2 wrap-anywhere">{[textoDe(l.v.artista), textoDe(l.v.tom) && `tom ${textoDe(l.v.tom)}`].filter(Boolean).join(', ')}</span>
                  </button>
                  {!tocada(l) && (
                    <>
                      <SoIcone rotulo={`Trocar ${textoDe(l.v.titulo)} por outra`} onClick={() => troca(l)}>
                        <RefreshCw size={19} aria-hidden />
                      </SoIcone>
                      <Botao onClick={() => toca(l)}>
                        Pratiquei
                      </Botao>
                    </>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}
        {L.length > 0 ? (
          <>
            <div className="vidro mb-4 grid gap-3 p-4">
              <input type="search" aria-label="Procurar música, artista, tom ou progressão" placeholder="Música, artista ou tom" className="campo" value={q} onChange={e => poeQ(e.target.value)} />
              <Fichas some rotulo="Nível" valor={nivel} opcoes={niveis} muda={poeNivel} />
              <Fichas some rotulo="Base harmônica" valor={bh} opcoes={bhs} muda={poeBh} />
              <label className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="text-ink2">{quantos(V.length, 'música', 'músicas')}</span>
                <select aria-label="Ordem" className="campo w-auto! font-semibold" value={ordem} onChange={e => poeOrdem(e.target.value as Ordem)}>
                  <option value="parada">Há mais tempo sem tocar</option>
                  <option value="nome">Nome</option>
                  <option value="nivel">Nível</option>
                  <option value="bh">Base harmônica</option>
                </select>
              </label>
            </div>
            <Lista
              key={[nivel, bh, ordem, busca].join()}
              className={CARTAO}
              L={V}
              item={l => {
                const n = niveis.find(o => o.id === l.v.nivel)
                const b = bhs.find(o => o.id === l.v.bh)
                return (
                  <li key={l.id} className="flex items-center gap-2 border-b border-linha py-1.5 last:border-0">
                    <button type="button" onClick={() => abre(l.id)} className="min-h-13 min-w-0 flex-1 text-left">
                      <span className="block wrap-anywhere">
                        <b className="font-semibold">{textoDe(l.v.titulo) || 'Sem nome'}</b>
                        {textoDe(l.v.artista) && <span className="text-ink2">, {textoDe(l.v.artista)}</span>}
                      </span>
                      <span className="flex flex-wrap items-center gap-x-3 text-[14.5px] text-ink2">
                        {n && (
                          <span className="inline-flex items-center gap-1.5">
                            <Ponto cor={n.cor} />
                            {n.nome}
                          </span>
                        )}
                        {b && (
                          <span className="inline-flex items-center gap-1.5">
                            <Ponto cor={b.cor} />
                            {b.nome}
                          </span>
                        )}
                        <span>{haQuanto(semTocar(l, hoje))}</span>
                      </span>
                    </button>
                    {!tocada(l) && (
                      <SoIcone rotulo={`Pratiquei ${textoDe(l.v.titulo)}`} onClick={() => toca(l)}>
                        <Check size={22} aria-hidden />
                      </SoIcone>
                    )}
                  </li>
                )
              }}
            />
            {!V.length && <Nada>Nenhuma música com estes filtros.</Nada>}
          </>
        ) : (
          <Nada>Coloque a primeira música, ou cole a lista inteira de uma vez: uma por linha, como “Música - Artista - Tom”, ou copiada de uma planilha.</Nada>
        )}
      </div>
      {(id === 'nova' || naMao) && <Editar key={naMao?.id ?? 'nova'} l={naMao} aoFechar={() => (abre(null), arg && location.replace('#/musicas'))} />}
      {cola && <Colar L={L} aoFechar={() => poeCola(false)} />}
      {sorteia && <Sortear L={L} aoFechar={() => poeSorteia(false)} />}
    </>
  )
}

function Editar({ l, aoFechar }: { l?: Linha; aoFechar: () => void }) {
  const hoje = useHoje()
  const niveis = useOpcoes('m-musicas', 'nivel')
  const bhs = useOpcoes('m-musicas', 'bh')
  const falta = useOpcoes('m-musicas', 'solo')
  const ouvidos = useOpcoes('m-musicas', 'ouvido')
  const comos = useOpcoes('m-praticas', 'como')
  const PR = useLinhas('m-praticas')
  const [v, poe] = useState<Record<string, string | undefined>>(() => Object.fromEntries(['titulo', 'artista', 'tom', 'graus', 'nivel', 'bh', 'solo', 'ouvido', 'link', 'notas'].map(k => [k, textoDe(l?.v[k]) || undefined])))
  const muda = (k: string) => (x: string | undefined) => poe(o => ({ ...o, [k]: x }))
  const campo = (k: string, t: string, x: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Rotulo t={t}>
      <input className="campo" maxLength={500} value={v[k] ?? ''} onChange={e => muda(k)(e.target.value)} {...x} />
    </Rotulo>
  )
  const minhas = l ? (PR ?? []).filter(p => (p.v.musica as string[] | undefined)?.[0] === l.id).sort((a, b) => (textoDe(a.v.data) < textoDe(b.v.data) ? 1 : -1)) : []
  const deHoje = minhas.find(p => p.v.data === hoje)
  const link = v.link && /^https?:\/\//i.test(v.link) ? v.link : undefined
  return (
    <Dialogo titulo={l ? 'Música' : 'Nova música'} aoFechar={aoFechar}>
      {l && (
        <section className="mb-5 rounded-2xl bg-suave p-4">
          <p>
            {haQuanto(semTocar(l, hoje))}
            {minhas.length > 0 && `. ${quantos(minhas.length, 'prática', 'práticas')} desde ${dataCompleta(textoDe(minhas.at(-1)!.v.data) || hoje)}`}.
          </p>
          {deHoje ? (
            <div className="mt-3">
              <Fichas rotulo="Como foi hoje" valor={textoDe(deHoje.v.como) || undefined} opcoes={comos} muda={x => fazer(gravar([celulas(deHoje.id, { como: x })]))} />
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <Botao jeito="cheio" onClick={() => fazer(gravar(praticar(l, hoje)), 'Prática de hoje guardada.')}>
                <Check size={18} aria-hidden /> Pratiquei
              </Botao>
              {link && (
                <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-papel px-4 font-semibold">
                  <ExternalLink size={18} aria-hidden /> Abrir a cifra
                </a>
              )}
            </div>
          )}
        </section>
      )}
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          const x = Object.fromEntries(Object.entries(v).map(([k, s]) => [k, s?.trim() || undefined]))
          if (!x.titulo) return
          if (await fazer(gravar([l ? celulas(l.id, x) : novaLinhaDe('m-musicas', x)]), l ? undefined : 'Música guardada.')) aoFechar()
        }}
      >
        {campo('titulo', 'Música', { required: true, ...(!l && { 'data-foco': '' } as object) })}
        <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-3">
          {campo('artista', 'Artista')}
          {campo('tom', 'Tom', { placeholder: 'Am' })}
        </div>
        <div>
          {campo('graus', 'Progressão', { placeholder: 'I V VIm IV' })}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {GRAUS.map(g => (
              <button key={g} type="button" aria-label={`Acrescentar ${g}`} onClick={() => muda('graus')([v.graus?.trim(), g].filter(Boolean).join(' '))} className="min-h-10 rounded-lg bg-suave px-3 font-semibold hover:bg-forte">
                {g}
              </button>
            ))}
          </div>
        </div>
        <Fichas rotulo="Nível" valor={v.nivel} opcoes={niveis} muda={muda('nivel')} />
        <Fichas rotulo="Base harmônica" valor={v.bh} opcoes={bhs} muda={muda('bh')} />
        <Fichas rotulo="Solo" valor={v.solo} opcoes={falta} muda={muda('solo')} />
        <Fichas rotulo="Percepção harmônica" valor={v.ouvido} opcoes={ouvidos} muda={muda('ouvido')} />
        {campo('link', 'Link da cifra ou do áudio', { inputMode: 'url' })}
        <Rotulo t="Notas">
          <textarea className="campo" rows={3} maxLength={5000} value={v.notas ?? ''} onChange={e => muda('notas')(e.target.value)} />
        </Rotulo>
        <footer className="flex items-center justify-between gap-3">
          {l ? (
            <Botao jeito="risco" onClick={() => (aoFechar(), fazer(excluir('linhas', l.id), 'Música na lixeira.'))}>
              Excluir
            </Botao>
          ) : (
            <span />
          )}
          <Botao type="submit" jeito="cheio" disabled={!v.titulo?.trim()}>
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

function Colar({ L, aoFechar }: { L: Linha[]; aoFechar: () => void }) {
  const [t, poe] = useState('')
  const N = useMemo(() => lerLista(t), [t])
  const r = useMemo(() => juntarLista(N, L), [N, L])
  return (
    <Dialogo titulo="Colar lista" aoFechar={aoFechar}>
      <p className="mb-3">Uma música por linha. Vale “Música - Artista - Tom - Ouro - BH2” ou as colunas copiadas direto de uma planilha, com o cabeçalho.</p>
      <textarea data-foco aria-label="Lista de músicas" className="campo" rows={9} value={t} onChange={e => poe(e.target.value)} />
      {N.length > 0 && (
        <div role="status" className="mt-3">
          <p>
            <b className="font-semibold">{quantos(r.novas, 'música nova', 'músicas novas')}</b>
            {r.completadas > 0 && `, ${quantos(r.completadas, 'já existia e ganha', 'já existiam e ganham')} o que faltava`}
            {N.length - r.novas - r.completadas > 0 && `, ${quantos(N.length - r.novas - r.completadas, 'repetida fica', 'repetidas ficam')} de fora`}.
          </p>
          <ul className="mt-2 text-ink2">
            {N.slice(0, 3).map((m, i) => (
              <li key={i} className="truncate">
                {[m.titulo, m.artista, m.tom && `tom ${m.tom}`, m.nivel, m.bh?.toUpperCase()].filter(Boolean).join(', ')}
              </li>
            ))}
          </ul>
        </div>
      )}
      <footer className="mt-5 flex justify-end">
        <Botao jeito="cheio" disabled={!r.M.length} onClick={async () => (await fazer(gravar(r.M), `${quantos(r.novas, 'música guardada', 'músicas guardadas')}.`)) && aoFechar()}>
          Guardar
        </Botao>
      </footer>
    </Dialogo>
  )
}

function Sortear({ L, aoFechar }: { L: Linha[]; aoFechar: () => void }) {
  const hoje = useHoje()
  const niveis = useOpcoes('m-musicas', 'nivel')
  const bhs = useOpcoes('m-musicas', 'bh')
  const [n, poeN] = useState<string>('5')
  const [nivel, poeNivel] = useState<string | undefined>()
  const [bh, poeBh] = useState<string | undefined>()
  const O = L.filter(l => (!nivel || l.v.nivel === nivel) && (!bh || l.v.bh === bh))
  return (
    <Dialogo titulo="Sortear o que tocar" aoFechar={aoFechar}>
      <div className="grid gap-4">
        <Fichas obriga rotulo="Quantas" valor={n} opcoes={['3', '5', '8', '12'].map(x => ({ id: x, nome: x }))} muda={x => poeN(x!)} />
        <Fichas rotulo="Nível" valor={nivel} opcoes={niveis} muda={poeNivel} />
        <Fichas rotulo="Base harmônica" valor={bh} opcoes={bhs} muda={poeBh} />
        <p className="text-ink2">{O.length ? `${quantos(O.length, 'música serve', 'músicas servem')}. As que estão há mais tempo paradas têm mais chance.` : 'Nenhuma música com esta combinação.'}</p>
        <Botao
          jeito="cheio"
          disabled={!O.length}
          onClick={async () => {
            await poeConf('sessao-musicas', { dia: hoje, ids: sortear(O, +n, hoje).map(l => l.id) } satisfies Sessao)
            aoFechar()
            scrollTo(0, 0)
          }}
        >
          <Dices size={18} aria-hidden /> Sortear
        </Botao>
      </div>
    </Dialogo>
  )
}

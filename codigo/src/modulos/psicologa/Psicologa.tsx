import { CalendarPlus, ChevronLeft, LockKeyhole, Pencil, PencilLine, Plus, Search, Trash2 } from 'lucide-react'
import { useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { ir, trocar } from '../../app/rota'
import { useTranca } from '../../app/tranca'
import { leConf, poeConf } from '../../dados/banco'
import { dataDe, dataFalada, emDias, horaFalada, maiuscula, somaDias, type Dia } from '../../dados/datas'
import { gravar } from '../../dados/gravar'
import { quantos } from '../../motor/texto'
import { Bloco as Caixa, Botao, Dialogo, Escolha, Lista, Nada, Ponto, Rotulo, Seta, SoIcone } from '../../ui/ui'
import { useModulo } from '../nucleo/ganchos'
import { celulas } from '../nucleo/modulo'
import { doTopico, jaFaladas, paraLevar, procurar, proxima, trecho, type Bloco, type Reflexao, type Topico, type Tudo } from './contas'
import { Escrever } from './Escrever'
import { Cartao, EditarSolto, EscolherTopicos, Pedaco, SemTopico, type Solto } from './pecas'
import { abrirSessao, excluirReflexao, excluirTopico, marcarSessao, mudaBloco, novaReflexao, useTudo } from './usar'

type Parte = 'reflexoes' | 'recordacoes' | 'sessoes'
export function Psicologa({ arg }: { arg: string }) {
  const pronto = useModulo('psicologa')
  const x = useTudo()
  const hoje = useHoje()
  const [solto, poeSolto] = useState<Solto | null>(null)
  if (!pronto || !x) return <Cabeca titulo="Psicóloga" />
  const r = arg.startsWith('r-') ? x.R.find(r => r.id === arg.slice(2)) : undefined
  const t = arg.startsWith('t-') ? x.T.find(t => t.id === arg.slice(2)) : undefined
  const abre = (b: Bloco) => poeSolto({ b })
  return (
    <>
      {r ? (
        <Escrever key={r.id} r={r} x={x} hoje={hoje} />
      ) : t || arg === 't-' ? (
        <UmTopico t={t ?? null} x={x} hoje={hoje} abre={abre} nova={() => poeSolto({ topicos: t ? [t.id] : [] })} />
      ) : (
        <Inicio parte={arg === 'recordacoes' || arg === 'sessoes' ? arg : 'reflexoes'} x={x} hoje={hoje} abre={abre} novo={poeSolto} />
      )}
      {solto && <EditarSolto s={solto} x={x} hoje={hoje} aoFechar={() => poeSolto(null)} />}
    </>
  )
}

function Inicio({ parte, x, hoje, abre, novo }: { parte: Parte; x: Tudo; hoje: Dia; abre: (b: Bloco) => void; novo: (s: Solto) => void }) {
  const [q, poeQ] = useState('')
  const busca = useDeferredValue(q)
  const achados = useMemo(() => procurar(x, busca), [x, busca])
  const procura = !!busca.trim()
  return (
    <>
      <Cabeca titulo="Psicóloga" />
      <div className="max-w-3xl">
        {parte === 'reflexoes' && <ConvitePin />}
        <Escolha rotulo="Partes" className="mb-4" valor={parte} opcoes={[['reflexoes', 'Reflexões'], ['recordacoes', 'Recordações'], ['sessoes', 'Sessões']]} muda={p => (poeQ(''), trocar('psicologa' + (p === 'reflexoes' ? '' : '/' + p)))} />
        {parte !== 'sessoes' && x.B.length > 3 && (
          <label className="relative mb-4 block">
            <Search size={19} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink2" />
            <input className="campo pl-11!" type="search" aria-label="Procurar no que você escreveu" placeholder="Procurar no que você escreveu" value={q} onChange={e => poeQ(e.target.value)} />
          </label>
        )}
        {procura && parte !== 'sessoes' ? (
          <>
            <Lista key={busca} L={achados.r} item={r => <Cartao key={r.id} r={r} x={x} hoje={hoje} />} />
            {achados.b.length > 0 && (
              <Caixa titulo="Recordações">
                <Lista key={busca} L={achados.b} item={b => <Pedaco key={b.id} b={b} x={x} hoje={hoje} abre={abre} />} />
              </Caixa>
            )}
            {!achados.r.length && !achados.b.length && <p className="vidro px-4 py-3">Nada com essas palavras.</p>}
          </>
        ) : parte === 'reflexoes' ? (
          <Reflexoes x={x} hoje={hoje} />
        ) : parte === 'recordacoes' ? (
          <Recordacoes x={x} novo={novo} />
        ) : (
          <Sessoes x={x} hoje={hoje} abre={abre} novo={novo} />
        )}
      </div>
    </>
  )
}

/** Uma vez só, em quem ainda não tem PIN */
function ConvitePin() {
  const { pronta, ligada } = useTranca()
  const nao = useLiveQuery(async () => !!(await leConf<boolean>('sem-pin-psi')), [])
  if (!pronta || ligada || nao !== false) return null
  return (
    <div className="vidro mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 py-3 pr-3 pl-4">
      <LockKeyhole size={20} aria-hidden className="flex-none text-tinta" />
      <span className="flex-[1_1_220px]">Quer que só você abra esta parte? Com um PIN, ela fica trancada e cifrada, junto com Dinheiro.</span>
      <span className="flex flex-wrap gap-1">
        <Botao jeito="pes" onClick={() => ir('ajustes')}>
          Criar PIN
        </Botao>
        <Botao jeito="texto" className="px-2!" onClick={() => fazer(poeConf('sem-pin-psi', true), 'Certo. O PIN fica em Ajustes, se mudar de ideia.')}>
          Agora não
        </Botao>
      </span>
    </div>
  )
}

const mesDe = (d: Dia) => (d ? maiuscula(new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(dataDe(d))) : 'Sem dia')
function Reflexoes({ x, hoje }: { x: Tudo; hoje: Dia }) {
  const [n, poeN] = useState(30)
  const L = x.R.filter(r => !(r.sessao && r.data >= hoje && !r.B.some(b => b.texto.trim())))
  const M = new Map<string, Reflexao[]>()
  for (const r of L.slice(0, n)) M.set(mesDe(r.data), [...(M.get(mesDe(r.data)) ?? []), r])
  return (
    <>
      <Botao jeito="cheio" className="mb-4" onClick={() => novaReflexao(hoje)}>
        <PencilLine size={18} aria-hidden /> Nova reflexão
      </Botao>
      {!L.length && (
        <Caixa titulo="Escreva do seu jeito">
          <p>Cada reflexão é dividida em blocos: um para o que aconteceu, outro para o que sentiu, ou como preferir. Dá para mudar a ordem, dividir e juntar depois.</p>
          <p className="mt-2 text-ink2">Tudo se guarda sozinho, funciona sem internet e nunca vai em um pedido ao Claude.</p>
        </Caixa>
      )}
      {[...M].map(([mes, R]) => (
        <section key={mes} aria-label={mes}>
          <h2 className="sobre-cena mb-2 text-lg font-bold">{mes}</h2>
          <ul>
            {R.map(r => (
              <Cartao key={r.id} r={r} x={x} hoje={hoje} />
            ))}
          </ul>
        </section>
      ))}
      {L.length > n && (
        <Botao className="mb-4" onClick={() => poeN(n + 60)}>
          Mostrar mais ({L.length - n})
        </Botao>
      )}
    </>
  )
}

/** Os tópicos em quadros, cada um com quanto já se escreveu sobre ele */
function Recordacoes({ x, novo }: { x: Tudo; novo: (s: Solto) => void }) {
  const [cria, poeCria] = useState(false)
  const G = [...x.T.map(t => ({ t: t as Topico | null, L: doTopico(x, t.id) })), { t: null, L: doTopico(x, null) }].filter(g => g.t || g.L.length)
  return (
    <>
      <p className="mb-4 flex flex-wrap gap-2">
        <Botao jeito="cheio" onClick={() => novo({})}>
          <Plus size={18} aria-hidden /> Recordação
        </Botao>
        <Botao jeito="vidro" onClick={() => poeCria(true)}>
          <Plus size={18} aria-hidden /> Tópico
        </Botao>
      </p>
      {!x.T.length && (
        <Caixa titulo="Lembranças por tópico">
          <p className="mb-3">Crie um tópico e guarde nele o que for lembrando. Os blocos das reflexões que você marcar com o tópico também aparecem ali.</p>
          <EscolherTopicos T={x.T} sim={[]} muda={() => {}} />
        </Caixa>
      )}
      <ul className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:gap-4">
        {G.map(({ t, L }) => (
          <li key={t?.id ?? ''} className="min-w-0">
            <a href={'#/psicologa/t-' + (t?.id ?? '')} className="vidro flex h-full min-h-28 flex-col p-3.5 hover:brightness-105">
              <span className="flex items-start gap-2 font-bold">
                <span className="mt-1.5 flex-none leading-none">{t ? <Ponto cor={t.cor} /> : <SemTopico />}</span>
                <span className="line-clamp-2 min-w-0 wrap-anywhere">{t?.nome ?? 'Sem tópico'}</span>
              </span>
              <span className="mt-1 line-clamp-2 text-[14px] text-ink2 wrap-anywhere">{L[0] ? trecho(L[0].texto || L[0].nome, 70) : 'Nada aqui ainda'}</span>
              {L.length > 0 && <span className="mt-auto pt-2 text-[14px] font-semibold tabular-nums">{quantos(L.length, 'recordação', 'recordações')}</span>}
            </a>
          </li>
        ))}
      </ul>
      {cria && (
        <Dialogo titulo="Tópicos" aoFechar={() => poeCria(false)}>
          <NovoTopico T={x.T} />
        </Dialogo>
      )}
    </>
  )
}
/** Criar vários em seguida; tocar em um que já existe abre ele */
const NovoTopico = ({ T }: { T: Topico[] }) => <EscolherTopicos T={T} sim={[]} muda={L => L[0] && T.some(t => t.id === L[0]) && ir('psicologa/t-' + L[0])} />

function UmTopico({ t, x, hoje, abre, nova }: { t: Topico | null; x: Tudo; hoje: Dia; abre: (b: Bloco) => void; nova: () => void }) {
  const [muda, poeMuda] = useState(false)
  const L = doTopico(x, t?.id ?? null)
  return (
    <div className="max-w-3xl">
      <a href="#/psicologa/recordacoes" className="sobre-cena -ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pr-3 pl-1.5 font-semibold hover:bg-suave">
        <ChevronLeft size={21} aria-hidden /> Recordações
      </a>
      <header className="sobre-cena mb-4 flex items-center gap-2.5">
        {t && <i aria-hidden className="size-4 flex-none rounded-[5px]" style={{ background: `var(--m${t.cor})` }} />}
        <h1 className="min-w-0 flex-1 text-[clamp(25px,3.2vw,34px)] leading-tight font-extrabold wrap-anywhere">{t?.nome ?? 'Sem tópico'}</h1>
        {t && (
          <SoIcone rotulo="Mudar o tópico" className="vidro text-ink!" onClick={() => poeMuda(true)}>
            <Pencil size={19} aria-hidden />
          </SoIcone>
        )}
      </header>
      <Botao jeito="cheio" className="mb-4" onClick={nova}>
        <Plus size={18} aria-hidden /> Recordação
      </Botao>
      {L.length ? (
        <div className="vidro mb-4 px-4 py-1">
          <Lista L={L} item={b => <Pedaco key={b.id} b={b} x={x} hoje={hoje} abre={abre} sem={t?.id} />} />
        </div>
      ) : (
        <p className="vidro px-4 py-3">Nada aqui ainda. Guarde uma recordação, ou marque um bloco de uma reflexão com este tópico.</p>
      )}
      {muda && t && <MudarTopico t={t} aoFechar={() => poeMuda(false)} />}
    </div>
  )
}
function MudarTopico({ t, aoFechar }: { t: Topico; aoFechar: () => void }) {
  const [nome, poeNome] = useState(t.nome)
  const [cor, poeCor] = useState(t.cor)
  return (
    <Dialogo titulo="Tópico" aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          const n = nome.replace(/\s+/g, ' ').trim()
          if (n && (await fazer(gravar([celulas(t.id, { nome: n, cor })])))) aoFechar()
        }}
      >
        <Rotulo t="Nome">
          <input data-foco className="campo" maxLength={60} value={nome} onChange={e => poeNome(e.target.value)} />
        </Rotulo>
        <div role="radiogroup" aria-label="Cor" className="flex flex-wrap gap-1.5">
          {Array.from({ length: 8 }, (_, c) => (
            <button key={c} type="button" role="radio" aria-checked={c === cor} aria-label={`Cor ${c + 1}`} onClick={() => poeCor(c)} className={`grid size-11 place-items-center rounded-full ${c === cor ? 'ring-3 ring-tinta ring-inset' : ''}`}>
              <i className="size-7 rounded-full" style={{ background: `var(--m${c})` }} />
            </button>
          ))}
        </div>
        <footer className="flex flex-wrap justify-between gap-2">
          <Botao jeito="risco" onClick={async () => (aoFechar(), (await excluirTopico(t)) && trocar('psicologa/recordacoes'))}>
            <Trash2 size={18} aria-hidden /> Excluir
          </Botao>
          <Botao type="submit" jeito="cheio" disabled={!nome.trim()}>
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

function Sessoes({ x, hoje, abre, novo }: { x: Tudo; hoje: Dia; abre: (b: Bloco) => void; novo: (s: Solto) => void }) {
  const [marca, poeMarca] = useState(false)
  const p = proxima(x, hoje)
  const L = paraLevar(x)
  const F = jaFaladas(x)
  const antes = x.R.filter(r => r.sessao && r !== p)
  const marcador = (b: Bloco, sim: boolean): ReactNode => (
    <label className="grid size-11 flex-none cursor-pointer place-items-center">
      <input
        type="checkbox"
        className="size-6 accent-(--acento)"
        aria-label={`Já falei: ${trecho(b.nome || b.texto, 60)}`}
        checked={sim}
        onChange={() => mudaBloco(b.id, sim ? { falado: undefined, levar: true } : { falado: hoje }, sim ? undefined : 'Marcado como falado.')}
      />
    </label>
  )
  return (
    <>
      <section aria-label="Próxima sessão" className="vidro vidro-pes mb-4 px-5 py-4">
        <h2 className="text-[15px] font-semibold">Próxima sessão</h2>
        {p ? (
          <>
            <p className="font-tit text-2xl leading-tight font-extrabold">
              {dataFalada(p.data)}
              {p.hora && `, ${horaFalada(p.hora)}`}
            </p>
            <p className="mt-0.5">{maiuscula(emDias(p.data, hoje))}</p>
          </>
        ) : (
          <p className="mt-0.5">Nenhuma marcada.</p>
        )}
        <p className="mt-3 flex flex-wrap gap-2">
          <Botao jeito="pes" onClick={() => (p && p.data === hoje ? abrirSessao(p, hoje) : novaReflexao(hoje, true))}>
            <PencilLine size={18} aria-hidden /> Anotar sessão
          </Botao>
          <Botao className="bg-pes2! hover:brightness-95" onClick={() => poeMarca(true)}>
            <CalendarPlus size={18} aria-hidden /> {p ? 'Mudar' : 'Marcar'}
          </Botao>
        </p>
      </section>
      <Caixa
        titulo="Para levar"
        acao={
          <Botao onClick={() => novo({ levar: true })}>
            <Plus size={18} aria-hidden /> Assunto
          </Botao>
        }
      >
        {L.length ? <Lista L={L} item={b => <Pedaco key={b.id} b={b} x={x} hoje={hoje} abre={abre} antes={marcador(b, false)} />} /> : <Nada>Anote aqui o que quer conversar, ou toque em Levar em um bloco de uma reflexão.</Nada>}
        {F.length > 0 && (
          <details className="mt-2 border-t border-linha">
            <summary className="flex min-h-11 items-center font-semibold">
              Já conversado ({F.length})<Seta />
            </summary>
            <Lista L={F} item={b => <Pedaco key={b.id} b={b} x={x} hoje={hoje} abre={abre} antes={marcador(b, true)} />} />
          </details>
        )}
      </Caixa>
      {antes.length > 0 && (
        <section aria-label="Sessões anotadas">
          <h2 className="sobre-cena mb-2 text-lg font-bold">Sessões anotadas</h2>
          <Lista L={antes} passo={20} item={r => <Cartao key={r.id} r={r} x={x} hoje={hoje} />} />
        </section>
      )}
      {marca && <Marcar r={p} ultima={antes.find(r => r.data <= hoje)} hoje={hoje} aoFechar={() => poeMarca(false)} />}
    </>
  )
}
function Marcar({ r, ultima, hoje, aoFechar }: { r?: Reflexao; ultima?: Reflexao; hoje: Dia; aoFechar: () => void }) {
  const [data, poeData] = useState(() => {
    if (r) return r.data
    const s = ultima ? somaDias(ultima.data, 7) : ''
    return s >= hoje ? s : somaDias(hoje, 7)
  })
  const [hora, poeHora] = useState(r?.hora ?? ultima?.hora ?? '')
  return (
    <Dialogo titulo="Próxima sessão" aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (data && (await marcarSessao(r, data, hora))) aoFechar()
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Rotulo t="Dia">
            <input type="date" required min={hoje} className="campo" value={data} onChange={e => poeData(e.target.value)} />
          </Rotulo>
          <Rotulo t="Hora">
            <input type="time" className="campo" value={hora} onChange={e => poeHora(e.target.value)} />
          </Rotulo>
        </div>
        <footer className="flex flex-wrap justify-between gap-2">
          {r ? (
            <Botao jeito="risco" onClick={() => (aoFechar(), excluirReflexao(r))}>
              <Trash2 size={18} aria-hidden /> Desmarcar
            </Botao>
          ) : (
            <span />
          )}
          <Botao type="submit" jeito="cheio">
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

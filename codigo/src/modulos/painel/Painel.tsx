import { Check, Dices, Footprints, Plus, Table2, Upload } from 'lucide-react'
import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { useJa } from '../../app/ja'
import { Cabeca } from '../../app/Cabeca'
import { ir } from '../../app/rota'
import { leConf } from '../../dados/banco'
import { dataFalada, diaDaSemana, segunda, somaDias } from '../../dados/datas'
import type { Linha } from '../../dados/esquema'
import { gravar } from '../../dados/gravar'
import { useBases, usePaginas } from '../../dados/vivo'
import { quantos } from '../../motor/texto'
import { Botao, Dialogo, Nada } from '../../ui/ui'
import { haQuanto, praticar, semTocar } from '../musicas/lista'
import { useAjuste, useLinhas } from '../nucleo/ganchos'
import { poeAjuste, textoDe } from '../nucleo/modulo'
import { novaAqui } from '../paginas/Nova'
import { quando } from '../treino/Choque'
import { Corrida } from '../treino/Corrida'
import { nomeCheio } from '../treino/nomes'
import { choques, doDia, estadoDe, NOME, tipoDe, type Tipo } from '../treino/plano'
import { useAgora, useTreinos } from '../treino/usar'
import { grupos, type AjustePainel, type DoQuadro } from './grupos'
import { QuadroPlanilha } from './Planilha'

const larga = matchMedia('(min-width: 768px)')
const useLarga = () =>
  useSyncExternalStore(
    f => {
      larga.addEventListener('change', f)
      return () => larga.removeEventListener('change', f)
    },
    () => larga.matches,
  )
const PADRAO: AjustePainel = {}

/** A segunda aba: treino e músicas em quadros pequenos, e as planilhas abertas logo abaixo */
export function Painel() {
  const P = usePaginas()
  const B = useBases()
  const [aj, poeAj] = useJa(useAjuste('painel', PADRAO), x => fazer(poeAjuste('painel', x)))
  const tela = useLarga() ? 'larga' : 'celular'
  const [escolhe, poeEscolhe] = useState(false)
  const G = useMemo(() => (P && B && aj ? grupos(P, B, aj) : null), [P, B, aj])
  if (!P || !B || !aj || !G) return null
  const V = G.filter(g => !aj[g.id]?.fora)
  const muda = (id: string, q: DoQuadro) => poeAj({ ...aj, [id]: q })
  // Troca de lugar com o vizinho que está à vista; todos ganham um número, para a ordem nunca empatar
  const troca = (i: number, d: number) => () => {
    const L = [...V]
    ;[L[i], L[i + d]] = [L[i + d]!, L[i]!]
    const O = [...L, ...G.filter(g => aj[g.id]?.fora)]
    poeAj({ ...aj, ...Object.fromEntries(O.map((g, k) => [g.id, { ...aj[g.id], ordem: k }])) })
  }
  return (
    <>
      <Cabeca curta titulo="Painel">
        {G.length > 0 && (
          <Botao className="max-md:min-h-10 max-md:px-3" onClick={() => poeEscolhe(true)}>
            <Table2 size={18} aria-hidden /> Planilhas
          </Botao>
        )}
      </Cabeca>
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:mb-6 md:gap-4">
        <Treino B={B} />
        <Musicas B={B} />
      </div>
      {V.map((g, i) => (
        <QuadroPlanilha key={g.id} g={g} B={B} q={aj[g.id]} tela={tela} muda={q => muda(g.id, q)} sobe={i ? troca(i, -1) : undefined} desce={i < V.length - 1 ? troca(i, 1) : undefined} />
      ))}
      {!G.length ? (
        <section className="rounded-xl border border-linha p-4">
          <h2 className="text-lg font-bold">Planilhas</h2>
          <p className="mt-1">Nenhuma ainda. Assim que você trouxer ou criar uma, ela aparece aberta aqui.</p>
          <p className="mt-3 flex flex-wrap gap-2">
            <Botao jeito="cheio" onClick={() => ir('importar')}>
              <Upload size={18} aria-hidden /> Importar
            </Botao>
            <Botao onClick={() => novaAqui()}>
              <Plus size={18} aria-hidden /> Criar
            </Botao>
          </p>
        </section>
      ) : (
        !V.length && <Nada>As suas planilhas estão fora do Painel. Toque em Planilhas, no alto, para mostrar.</Nada>
      )}
      {escolhe && (
        <Dialogo titulo="Planilhas no Painel" aoFechar={() => poeEscolhe(false)}>
          <ul>
            {G.map(g => (
              <li key={g.id} className="border-b border-linha last:border-0">
                <label className="flex min-h-13 items-center gap-3 py-1.5">
                  <input type="checkbox" className="size-6 flex-none accent-(--azul)" checked={!aj[g.id]?.fora} onChange={e => muda(g.id, { ...aj[g.id], fora: e.target.checked ? undefined : true })} />
                  <span className="min-w-0">
                    <span className="block wrap-anywhere">{g.nome}</span>
                    {g.abas.length > 1 && <span className="block text-[14.5px] text-ink2">{quantos(g.abas.length, 'planilha', 'planilhas')}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex flex-wrap gap-2 border-t border-linha pt-4">
            <Botao onClick={() => (poeEscolhe(false), ir('importar'))}>
              <Upload size={18} aria-hidden /> Importar
            </Botao>
            <Botao onClick={() => (poeEscolhe(false), novaAqui())}>
              <Plus size={18} aria-hidden /> Nova
            </Botao>
          </p>
        </Dialogo>
      )}
    </>
  )
}

function Quadro({ titulo, vai, children }: { titulo: string; vai: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="flex min-w-0 flex-col rounded-xl bg-suave p-2.5 text-[14px] leading-snug md:p-4 md:text-[15.5px]">
      <a href={'#/' + vai} className="-m-1 mb-0 flex min-h-8 items-center justify-between rounded-lg p-1 hover:bg-forte">
        <h2 className="text-[16px] font-bold md:text-lg">{titulo}</h2>
        <span className="text-[13px] font-semibold text-tinta underline underline-offset-3 md:text-[14.5px]">Abrir</span>
      </a>
      {children}
    </section>
  )
}
const pequeno = 'min-h-9! rounded-lg! px-3! text-[14px]'

const SIGLA: Record<Tipo, ReactNode> = { a: 'A', b: 'B', c: 'C', corrida: <Footprints size={12} />, outro: '+' }
/** A semana em sete quadradinhos e o treino de hoje, com o botão de começar */
function Treino({ B }: { B: Map<string, unknown> }) {
  const hoje = useHoje()
  const x = useTreinos()
  const agora = useAgora()
  const [corre, poeCorre] = useState<Linha | null>(null)
  if (B.has('m-treinos') && !x) return <Quadro titulo="Treino" vai="treino">{null}</Quadro>
  if (!x?.aj.semana)
    return (
      <Quadro titulo="Treino" vai="treino">
        <p className="mt-1 mb-2.5">Monte a sua semana uma vez, e ela se repete.</p>
        <Botao className={`mt-auto bg-papel! ${pequeno}`} onClick={() => ir('treino')}>
          Montar
        </Botao>
      </Quadro>
    )
  const S = Array.from({ length: 7 }, (_, i) => somaDias(segunda(hoje), i))
  const vale = (d: string) => doDia(x.T, d).filter(l => estadoDe(l) !== 'pulado')
  const H = vale(hoje)
  const falta = H.find(l => estadoDe(l) !== 'feito')
  const prox = H.length ? undefined : Array.from({ length: 10 }, (_, i) => somaDias(hoje, i + 1)).find(d => vale(d).length)
  return (
    <Quadro titulo="Treino" vai="treino">
      <ol className="mt-1.5 grid grid-cols-7 gap-[3px] md:max-w-64">
        {S.map(d => {
          const L = vale(d)
          const feito = L.length > 0 && L.every(l => estadoDe(l) === 'feito')
          const diz = `${dataFalada(d)}: ${L.length ? L.map(l => NOME[tipoDe(l)] + (estadoDe(l) === 'feito' ? ', feito' : '')).join(' e ') : 'descanso'}`
          return (
            <li key={d} className="grid justify-items-center gap-0.5" aria-label={diz}>
              <span aria-hidden className={`text-[11.5px] leading-4 ${d === hoje ? 'font-bold text-tinta' : 'text-ink2'}`}>
                {'DSTQQSS'[diaDaSemana(d)]}
              </span>
              <span aria-hidden className={`flex h-[19px] w-full items-center justify-center rounded-[5px] text-[11.5px] leading-none font-bold md:h-7 md:text-[13px] ${feito ? 'bg-azul text-white' : L.length ? 'border border-ink2/60 bg-papel' : ''} ${d === hoje ? 'outline-2 outline-offset-1 outline-tinta' : ''}`}>
                {L.length > 1 ? L.length : L[0] ? SIGLA[tipoDe(L[0])] : <i className="size-1 rounded-full bg-ink2/50" />}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="mt-2.5 mb-2">
        {H.length ? (
          <>
            <b className="font-semibold">{H.map(l => nomeCheio(tipoDe(l))).join(' e ')}</b>
            {falta ? '' : ', feito'}
          </>
        ) : prox ? (
          <>Hoje é descanso. {vale(prox).map(l => NOME[tipoDe(l)]).join(' e ')} {quando(prox, hoje).replace(/, \d+ de .*/, '')}.</>
        ) : (
          'Hoje é descanso.'
        )}
      </p>
      {choques(x.T, hoje, x.aj.ignora).length > 0 && (
        <a href="#/treino" className="mb-2 block rounded-lg bg-marca px-2 py-1 font-medium underline underline-offset-3">
          Dia B e corrida no mesmo dia
        </a>
      )}
      {falta &&
        tipoDe(falta) !== 'outro' &&
        (tipoDe(falta) === 'corrida' ? (
          <Botao className={`mt-auto bg-papel! ${pequeno}`} onClick={() => poeCorre(falta)}>
            Registrar corrida
          </Botao>
        ) : (
          <Botao jeito="cheio" className={`mt-auto ${pequeno}`} onClick={() => ir('treino/fazer-' + falta.id)}>
            {agora?.id === falta.id ? 'Continuar' : 'Começar'}
          </Botao>
        ))}
      {corre && <Corrida l={corre} dia={hoje} aoFechar={() => poeCorre(null)} />}
    </Quadro>
  )
}

/** A sessão sorteada de hoje ou, sem ela, as músicas paradas há mais tempo */
function Musicas({ B }: { B: Map<string, unknown> }) {
  const hoje = useHoje()
  const L = useLinhas('m-musicas')
  const sessao = useLiveQuery(async () => (await leConf<{ dia: string; ids: string[] } | null>('sessao-musicas')) ?? null, [])
  if ((B.has('m-musicas') && !L) || sessao === undefined) return <Quadro titulo="Músicas" vai="musicas">{null}</Quadro>
  if (!L?.length)
    return (
      <Quadro titulo="Músicas" vai="musicas">
        <p className="mt-1 mb-2.5">Guarde o repertório e veja o que está há tempo sem tocar.</p>
        <Botao className={`mt-auto bg-papel! ${pequeno}`} onClick={() => ir('musicas')}>
          Adicionar
        </Botao>
      </Quadro>
    )
  const S = sessao?.dia === hoje ? sessao.ids.flatMap(id => L.find(l => l.id === id) ?? []) : []
  const M = (S.length ? S : [...L].sort((a, b) => (textoDe(a.v.ultima) < textoDe(b.v.ultima) ? -1 : textoDe(a.v.ultima) > textoDe(b.v.ultima) ? 1 : 0))).slice(0, 3)
  return (
    <Quadro titulo="Músicas" vai="musicas">
      <p className="text-[13px] text-ink2">{S.length ? 'Sessão de hoje' : 'Há mais tempo sem tocar'}</p>
      <ul className="mt-0.5">
        {M.map(l => {
          const nome = textoDe(l.v.titulo) || 'Sem nome'
          const ja = l.v.ultima === hoje
          return (
            <li key={l.id} className="flex items-center border-b border-linha last:border-0">
              <a href={'#/musicas/' + l.id} className="min-w-0 flex-1 py-1">
                <span className={`block truncate font-semibold ${ja ? 'text-ink2 line-through' : ''}`}>{nome}</span>
                <span className="block truncate text-[12.5px] text-ink2 md:text-[14px]">{haQuanto(semTocar(l, hoje))}</span>
              </a>
              <button
                type="button"
                disabled={ja}
                aria-label={ja ? `${nome} já foi praticada hoje` : `Pratiquei ${nome}`}
                title="Pratiquei"
                onClick={() => fazer(gravar(praticar(l, hoje)), `${nome} praticada hoje.`)}
                className={`-mr-1.5 grid size-10 flex-none place-items-center rounded-lg ${ja ? 'text-tinta' : 'text-ink2 hover:bg-forte hover:text-ink'}`}
              >
                <Check size={18} aria-hidden />
              </button>
            </li>
          )
        })}
      </ul>
      {L.length > 3 && !S.length && (
        <Botao className={`mt-auto bg-papel! ${pequeno}`} onClick={() => ir('musicas')}>
          <Dices size={16} aria-hidden /> Sortear
        </Botao>
      )}
    </Quadro>
  )
}

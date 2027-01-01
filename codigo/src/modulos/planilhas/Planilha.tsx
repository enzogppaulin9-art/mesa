import { ArrowDownUp, CalendarDays, ChartColumn, Columns3, Eye, EyeOff, FileDown, FileUp, Filter, LayoutGrid, Plus, Receipt, Search, SquareKanban, Sun, Table2, Trash2, X } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { aviso, fazer } from '../../app/avisos'
import { useJa } from '../../app/ja'
import { ir } from '../../app/rota'
import type { Base, Jeito, Visao } from '../../dados/esquema'
import { excluir, gravar, mudar } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { useMotor, type Aberta } from '../../dados/useMotor'
import { useVisoes, type Ficha } from '../../dados/vivo'
import { feitio, escolher, quantasRegras } from '../../motor/filtro'
import { quantos } from '../../motor/texto'
import { Botao, Dialogo, Rotulo, SoIcone } from '../../ui/ui'
import { Lancar } from '../dinheiro/Lancar'
import { deFabrica, type Todas } from '../paginas/arvore'
import { ItemMenu, Topo } from '../paginas/Topo'
import { anotar, novaLinha } from './acoes'
import { EditarColuna, EditarTotal } from './Colunas'
import { exportar } from './exportar'
import { Ficha as FichaLinha } from './Ficha'
import { Filtrar, filtraveis, mudarVisao, Ordenar } from './Filtros'
import { Grade } from './Grade'
import { Calendario, colunasData, Galeria, Grafico, graficoPadrao, numericas, OPERA, Quadro } from './Visoes'

export const JEITO: Record<Jeito, [string, typeof Table2]> = {
  tabela: ['Tabela', Table2],
  quadro: ['Quadro', SquareKanban],
  calendario: ['Calendário', CalendarDays],
  galeria: ['Galeria', LayoutGrid],
  grafico: ['Gráfico', ChartColumn],
}
type Aberto = { t: 'filtro' | 'ordem' | 'opcoes' | 'visao' | 'busca' | 'lanca' } | { t: 'coluna'; id: string | null } | { t: 'total' | 'linha'; id: string } | null

export default function Planilha({ p, P }: { p: Ficha; P: Todas }) {
  const a = useMotor(p.id)
  const V = useVisoes(p.id)
  const [qual, poeQual] = useState<string | null>(() => localStorage.getItem('visao-' + p.id))
  const [aberto, abre] = useState<Aberto>(null)
  const [q, poeQ] = useState<string | null>(null)
  const busca = useDeferredValue(q ?? '')
  const hoje = useHoje()
  // Veio da busca geral: já abre a linha achada
  useEffect(() => {
    const vai = () => {
      const id = sessionStorage.getItem('linha')
      if (!id || !a || a.vindo) return
      sessionStorage.removeItem('linha')
      if (a.motor.posicao(p.id, id) !== undefined) abre({ t: 'linha', id })
    }
    vai()
    // Já estava nesta planilha quando a busca achou a linha
    addEventListener('mesa-linha', vai)
    return () => removeEventListener('mesa-linha', vai)
  }, [a])
  // Planilha sem visão (as visões foram apagadas): mostra a tabela mesmo assim
  const visao = useMemo<Visao | undefined>(() => V?.find(v => v.id === qual) ?? V?.[0] ?? (V ? { id: '', criado: 0, mod: 0, base: p.id, nome: 'Tabela', jeito: 'tabela', ordem: 0 } : undefined), [V, qual])
  const L = useMemo(() => (a && visao ? escolher(a.motor, p.id, visao, busca) : []), [a, visao, busca])
  const colunas = useMemo(() => {
    const fora = new Set(visao?.ocultas)
    const C = a?.p.base.colunas ?? []
    const vis = C.filter(c => !fora.has(c.id))
    return vis.length ? vis : C.slice(0, 1)
  }, [a?.p.base, visao?.ocultas])
  if (!a || !visao || !V) return <Topo p={p} P={P} />
  const b = a.p.base
  const troca = (id: string) => {
    poeQual(id)
    localStorage.setItem('visao-' + p.id, id)
  }
  const nRegras = quantasRegras(visao.filtro)
  const criar = async (v?: Parameters<typeof novaLinha>[1]) => {
    try {
      abre({ t: 'linha', id: await novaLinha(b, v, visao) })
    } catch (e) {
      console.error(e)
      aviso('Não consegui criar a linha. Tente de novo.')
    }
  }
  const comum = { a, visao, L, colunas, abrirLinha: (id: string) => abre({ t: 'linha', id }), criar }
  const bot = 'min-h-11 px-3! max-md:px-2.5! text-[15px]'
  return (
    <>
      <Topo
        p={p}
        P={P}
        mais={fechar => (
          <>
            {!p.modelo && !deFabrica(p.id) && (
              <ItemMenu icone={<Receipt size={20} aria-hidden />} faz={() => (fechar(), abre({ t: 'lanca' }))}>
                Anotar gasto ou recebimento aqui
              </ItemMenu>
            )}
            <ItemMenu icone={<FileUp size={20} aria-hidden />} faz={() => (fechar(), ir('importar/para-' + p.id))}>
              Trazer linhas de um arquivo
            </ItemMenu>
            {(['xlsx', 'csv'] as const).map(t => (
              <ItemMenu key={t} icone={<FileDown size={20} aria-hidden />} desligado={a.vindo} faz={() => (fechar(), exportar(a.motor, p.id, colunas, L, t))}>
                Baixar esta visão em {t === 'xlsx' ? 'Excel' : 'CSV'}
              </ItemMenu>
            ))}
            {colunasData(b.colunas).length > 0 && (
              <ItemMenu
                icone={<Sun size={20} aria-hidden />}
                faz={() => {
                  fechar()
                  const status = b.colunas.find(c => c.tipo === 'escolha' && /status|situa|estado/i.test(c.nome)) ?? b.colunas.find(c => c.tipo === 'caixa')
                  fazer(mudar('bases', p.id, { hoje: b.hoje ? undefined : { data: colunasData(b.colunas)[0]!.id, estado: status?.id } }), b.hoje ? 'Saiu do Hoje.' : 'As linhas do dia agora aparecem no Hoje.')
                }}
              >
                {b.hoje ? 'Tirar do Hoje' : 'Mostrar as linhas do dia no Hoje'}
              </ItemMenu>
            )}
          </>
        )}
      />
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div role="tablist" aria-label="Visões" className="-mx-4 flex min-w-0 max-w-[100vw] gap-1 overflow-x-auto px-4 md:mx-0 md:max-w-full md:px-0">
          {V.map(v => {
            const I = JEITO[v.jeito][1]
            const esta = v.id === visao.id
            return (
              <button key={v.id} type="button" role="tab" aria-selected={esta} onClick={() => (esta ? abre({ t: 'opcoes' }) : troca(v.id))} className={`flex min-h-11 flex-none items-center gap-2 rounded-xl px-3 ${esta ? 'bg-forte font-bold text-tinta' : 'text-ink2 hover:bg-suave'}`}>
                <I size={18} aria-hidden />
                {v.nome}
              </button>
            )
          })}
          <SoIcone rotulo="Nova visão" onClick={() => abre({ t: 'visao' })}>
            <Plus size={19} aria-hidden />
          </SoIcone>
        </div>
        <div className="flex flex-1 basis-full flex-wrap items-center gap-1.5 md:basis-0 md:justify-end">
          {q === null ? (
            <SoIcone rotulo="Procurar nesta planilha" onClick={() => poeQ('')}>
              <Search size={20} aria-hidden />
            </SoIcone>
          ) : (
            <span className="flex w-full items-center gap-1 md:w-64">
              <input autoFocus className="campo" aria-label="Procurar nesta planilha" placeholder="Procurar" value={q} onChange={e => poeQ(e.target.value)} onKeyDown={e => e.key === 'Escape' && poeQ(null)} />
              <SoIcone rotulo="Fechar a procura" onClick={() => poeQ(null)}>
                <X size={19} aria-hidden />
              </SoIcone>
            </span>
          )}
          <Botao className={`${bot} ${nRegras ? 'bg-forte! text-tinta!' : ''}`} onClick={() => abre({ t: 'filtro' })}>
            <Filter size={17} aria-hidden className="max-md:hidden" /> Filtrar{nRegras ? ` (${nRegras})` : ''}
          </Botao>
          <Botao className={`${bot} ${visao.ordens?.length ? 'bg-forte! text-tinta!' : ''}`} onClick={() => abre({ t: 'ordem' })}>
            <ArrowDownUp size={17} aria-hidden className="max-md:hidden" /> Ordenar
          </Botao>
          <Botao className={bot} onClick={() => abre({ t: 'opcoes' })}>
            <Columns3 size={17} aria-hidden className="max-md:hidden" /> Opções
          </Botao>
          {visao.jeito !== 'tabela' && (
            <Botao jeito="cheio" className={bot} aria-label="Nova linha" onClick={() => criar()}>
              <Plus size={18} aria-hidden /> <span className="max-md:hidden">Linha</span>
            </Botao>
          )}
        </div>
      </div>
      {visao.jeito === 'tabela' && <Grade key={visao.id} a={a} visao={visao} L={L} colunas={colunas} filtrada={L.length < a.p.linhas.length} procura={!!busca.trim()} abrirLinha={comum.abrirLinha} abrirColuna={id => abre({ t: 'coluna', id })} abrirTotal={id => abre({ t: 'total', id })} />}
      {visao.jeito === 'quadro' && <Quadro {...comum} />}
      {visao.jeito === 'calendario' && <Calendario {...comum} />}
      {visao.jeito === 'galeria' && <Galeria {...comum} />}
      {visao.jeito === 'grafico' && <Grafico {...comum} />}
      <p role="status" className="mt-2 text-[15px] text-ink2">
        {L.length < a.p.linhas.length ? `${L.length.toLocaleString('pt-BR')} de ${quantos(a.p.linhas.length, 'linha', 'linhas')}` : quantos(L.length, 'linha', 'linhas')}
        {a.vindo && ', abrindo o resto…'}
      </p>
      {aberto?.t === 'filtro' && <Filtrar b={b} visao={visao} aoFechar={() => abre(null)} />}
      {aberto?.t === 'ordem' && <Ordenar b={b} visao={visao} aoFechar={() => abre(null)} />}
      {aberto?.t === 'opcoes' && <Opcoes a={a} visao={visao} unica={V.length < 2} coluna={id => abre({ t: 'coluna', id })} total={() => abre({ t: 'total', id: colunas[1]?.id ?? colunas[0]!.id })} aoFechar={() => abre(null)} />}
      {aberto?.t === 'visao' && <NovaVisao a={a} n={V.length} aoFechar={() => abre(null)} pronta={id => (troca(id), abre(null))} />}
      {aberto?.t === 'coluna' && <EditarColuna key={aberto.id ?? ''} a={a} id={aberto.id} visao={visao} aoFechar={() => abre(null)} />}
      {aberto?.t === 'total' && b.colunas.some(c => c.id === aberto.id) && <EditarTotal a={a} id={aberto.id} aoFechar={() => abre(null)} />}
      {aberto?.t === 'linha' && <FichaLinha a={a} id={aberto.id} aoFechar={() => abre(null)} />}
      {aberto?.t === 'lanca' && <Lancar em={p.id} dia={hoje} aoFechar={() => abre(null)} />}
    </>
  )
}

const padraoDe = (b: Base, j: Jeito): Partial<Visao> => (j === 'grafico' ? { grafico: graficoPadrao(b.colunas) } : j === 'calendario' ? { por: colunasData(b.colunas)[0]?.id } : j === 'quadro' ? { por: (b.colunas.find(c => c.tipo === 'escolha') ?? b.colunas.find(c => c.tipo === 'caixa'))?.id } : {})
function NovaVisao({ a, n, aoFechar, pronta }: { a: Aberta; n: number; aoFechar: () => void; pronta: (id: string) => void }) {
  const DIZ: Record<Jeito, string> = { tabela: 'Linhas e colunas, com outro filtro ou ordem', quadro: 'Cartões em pilhas, por situação', calendario: 'Cada linha no dia dela', galeria: 'Cartões lado a lado', grafico: 'Evolução e comparação em desenho' }
  return (
    <Dialogo titulo="Nova visão" aoFechar={aoFechar}>
      <p className="mb-2 text-ink2">As linhas são as mesmas em todas. Cada visão guarda o próprio filtro, ordem e colunas.</p>
      <ul className="-mx-2">
        {(Object.keys(JEITO) as Jeito[]).map(j => {
          const [nome, I] = JEITO[j]
          return (
            <li key={j}>
              <button
                type="button"
                className="flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-suave"
                onClick={async () => {
                  let id = ''
                  const ok = await fazer(
                    (async () => {
                      id = novoId()
                      await gravar([{ tabela: 'visoes', id, campos: { base: a.p.id, nome, jeito: j, ordem: n, ...padraoDe(a.p.base, j) } }])
                    })(),
                  )
                  if (ok) pronta(id)
                }}
              >
                <I size={21} aria-hidden className="flex-none text-tinta" />
                <span>
                  <span className="block font-semibold">{nome}</span>
                  <span className="block text-[14.5px] text-ink2">{DIZ[j]}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </Dialogo>
  )
}

function Opcoes({ a, visao, unica, coluna, total, aoFechar }: { a: Aberta; visao: Visao; unica: boolean; coluna: (id: string | null) => void; total: () => void; aoFechar: () => void }) {
  const b = a.p.base
  const [ocultas, poeOcultas] = useJa(visao.ocultas, x => mudarVisao(visao, { ocultas: x }))
  const fora = new Set(ocultas)
  const [nome, poeNome] = useState(visao.nome)
  const [grafico, poeGrafico] = useJa(visao.grafico, x => mudarVisao(visao, { grafico: x }))
  const g = grafico ?? graficoPadrao(b.colunas)
  const poeG = (x: Partial<typeof g>) => poeGrafico({ ...g, ...x })
  const por = visao.jeito === 'calendario' ? colunasData(b.colunas) : visao.jeito === 'quadro' ? b.colunas.filter(c => c.tipo === 'escolha' || c.tipo === 'caixa') : filtraveis(b).filter(c => ['escolha', 'texto', 'data', 'caixa', 'numero'].includes(feitio(c)))
  const guardaNome = () => {
    const n = nome.trim()
    if (n && n !== visao.nome) mudarVisao(visao, { nome: n.slice(0, 80) })
  }
  return (
    <Dialogo
      titulo="Opções da visão"
      aoFechar={() => {
        guardaNome()
        aoFechar()
      }}
    >
      <div className="grid gap-4">
        <Rotulo t="Nome da visão">
          <input className="campo" value={nome} maxLength={80} onChange={e => poeNome(e.target.value)} onBlur={guardaNome} />
        </Rotulo>
        <Rotulo t="Mostrar como">
          <select className="campo" value={visao.jeito} onChange={e => mudarVisao(visao, { jeito: e.target.value as Jeito, ...padraoDe(b, e.target.value as Jeito) })}>
            {(Object.keys(JEITO) as Jeito[]).map(j => (
              <option key={j} value={j}>
                {JEITO[j][0]}
              </option>
            ))}
          </select>
        </Rotulo>
        {['tabela', 'quadro', 'calendario'].includes(visao.jeito) && (
          <Rotulo t={{ tabela: 'Agrupar por', quadro: 'Pilhas por', calendario: 'Dia de cada linha' }[visao.jeito as 'tabela']!}>
            <select className="campo" value={visao.por ?? ''} onChange={e => mudarVisao(visao, { por: e.target.value || undefined })}>
              {visao.jeito === 'tabela' && <option value="">Sem grupos</option>}
              {por.map(c => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </Rotulo>
        )}
        {visao.jeito === 'grafico' && (
          <>
            <Rotulo t="Desenho">
              <select className="campo" value={g.forma} onChange={e => poeG({ forma: e.target.value as 'barras' })}>
                <option value="linha">Linha, para ver a evolução</option>
                <option value="barras">Barras, para comparar</option>
              </select>
            </Rotulo>
            <Rotulo t="Separar por">
              <select className="campo" value={g.x} onChange={e => poeG({ x: e.target.value })}>
                {filtraveis(b).map(c => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </Rotulo>
            <Rotulo t="Medir">
              <select className="campo" value={g.op} onChange={e => poeG({ op: e.target.value as 'soma', y: g.y ?? numericas(b.colunas)[0]?.id })}>
                {(Object.keys(OPERA) as (keyof typeof OPERA)[]).filter(o => o === 'conta' || numericas(b.colunas).length).map(o => (
                  <option key={o} value={o}>
                    {OPERA[o]}
                  </option>
                ))}
              </select>
            </Rotulo>
            {g.op !== 'conta' && (
              <Rotulo t="Da coluna">
                <select className="campo" value={g.y ?? ''} onChange={e => poeG({ y: e.target.value })}>
                  {numericas(b.colunas).map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </Rotulo>
            )}
          </>
        )}
      </div>
      {visao.jeito !== 'grafico' && (
        <>
          <h3 className="mt-5 mb-1 font-sans text-[16px] font-bold">Colunas</h3>
          <ul>
            {b.colunas.map(c => (
              <li key={c.id} className="flex items-center gap-1">
                <button type="button" onClick={() => coluna(c.id)} className="min-h-11 min-w-0 flex-1 truncate rounded-xl px-2 text-left hover:bg-suave">
                  {c.nome}
                </button>
                <SoIcone rotulo={fora.has(c.id) ? `Mostrar ${c.nome}` : `Esconder ${c.nome}`} onClick={() => poeOcultas(fora.has(c.id) ? ocultas!.filter(x => x !== c.id) : [...(ocultas ?? []), c.id])}>
                  {fora.has(c.id) ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden className="text-tinta" />}
                </SoIcone>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex flex-wrap gap-2">
            <Botao onClick={() => coluna(null)}>
              <Plus size={18} aria-hidden /> Coluna
            </Botao>
            {visao.jeito === 'tabela' && !b.total && <Botao onClick={total}>Linha de total</Botao>}
          </p>
        </>
      )}
      <footer className="mt-5 flex justify-between gap-2 border-t border-linha pt-4">
        {unica ? (
          <span />
        ) : (
          <Botao
            jeito="risco"
            onClick={async () => {
              aoFechar()
              await fazer(anotar(excluir('visoes', visao.id)), 'Visão excluída. As linhas continuam na planilha.')
            }}
          >
            <Trash2 size={18} aria-hidden /> Excluir visão
          </Botao>
        )}
        <Botao jeito="cheio" onClick={() => (guardaNome(), aoFechar())}>
          Pronto
        </Botao>
      </footer>
    </Dialogo>
  )
}

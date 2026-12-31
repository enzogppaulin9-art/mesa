import { Check, CornerDownRight, Pencil, Plus, Split, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { ir, trocar } from '../../app/rota'
import { dataCompleta, dataFalada, diaRelativo, diasEntre, maiuscula, somaDias, type Dia } from '../../dados/datas'
import type { Linha } from '../../dados/esquema'
import { excluir, gravar } from '../../dados/gravar'
import { useCaderno } from '../../elo/caderno'
import { Tracado, type PontoG } from '../../ui/graficos'
import { Bloco, Botao, Dialogo, Escolha, Nada, Rotulo, Seta, SoIcone } from '../../ui/ui'
import { constancia, quandoFalado } from '../habitos/contas'
import { useModulo } from '../nucleo/ganchos'
import { novaLinhaDe, numeroDe, textoDe } from '../nucleo/modulo'
import { Planilhas } from '../nucleo/pecas'
import { Editar, type Rascunho } from '../tarefas/Editar'
import { Linha as LinhaTarefa } from '../tarefas/Linha'
import { Barra, Etiqueta, LinhaMeta, pctFalado } from './Barra'
import { celulasDaMeta, EditarMeta } from './Editar'
import { andamento, diasParada, falar, filhas, janela, NOME_MEDIDA, repartir, resumo, ritmo, somada, tarefasDe, type Meta } from './medidas'
import { anotar, encerrar, somarEm, prorrogar, reabrir, useMetas, type TudoMetas } from './usar'

const ORDEM = ['ano', 'trimestre', 'mes', 'semana', 'livre']
const IDEIAS = ['Correr 40 km por mês', 'Estudar 10 horas por semana', 'Ter 10 músicas em Ouro', 'Treinar 12 vezes por mês', 'Juntar R$ 1.000 este ano', 'Gastar no máximo R$ 800 por mês']

export function Metas({ arg }: { arg: string }) {
  const pronto = useModulo('metas')
  const x = useMetas()
  const hoje = useHoje()
  if (!pronto || !x) return <Cabeca titulo="Metas" />
  const m = arg && arg !== 'nova' ? x.M.find(m => m.id === arg) : undefined
  if (m && !x.A.get(m.id)!.trancada) return <Uma key={m.id} m={m} x={x} hoje={hoje} />
  return <Todas x={x} hoje={hoje} nova={arg === 'nova'} />
}

function Todas({ x, hoje, nova }: { x: TudoMetas; hoje: Dia; nova: boolean }) {
  const [ver, poeVer] = useState<'ativa' | 'feita' | 'guardada'>('ativa')
  const [cria, poeCria] = useState<Partial<Meta> | null>(null)
  const abertas = x.M.filter(m => !x.A.get(m.id)!.trancada)
  const trancadas = x.M.length - abertas.length
  const L = abertas.filter(m => m.estado === ver)
  const tem = (id?: string) => !!id && L.some(o => o.id === id)
  const ordem = (a: Meta, b: Meta) => ORDEM.indexOf(a.alcance) - ORDEM.indexOf(b.alcance) || (x.A.get(a.id)!.fim < x.A.get(b.id)!.fim ? -1 : +(x.A.get(a.id)!.fim > x.A.get(b.id)!.fim)) || (a.nome < b.nome ? -1 : 1)
  const vistas = new Set<string>()
  const ramo = (m: Meta, nivel: number) => {
    if (vistas.has(m.id)) return null
    vistas.add(m.id)
    const F = L.filter(o => o.mae === m.id).sort(ordem)
    return (
      <li key={m.id} className={nivel ? '' : 'vidro mb-3 px-4 py-1'}>
        <LinhaMeta m={m} a={x.A.get(m.id)!} f={x.F.get(m.id)!} hoje={hoje} parada={diasParada(x.A.get(m.id)!, m, hoje, x.criada.get(m.id))} />
        {x.F.get(m.id) === 'chegou' && (
          <Botao jeito="cheio" className="mb-3" onClick={() => encerrar(m, 'feita', hoje)}>
            <Check size={18} aria-hidden /> Concluir
          </Botao>
        )}
        {F.length > 0 && <ul className={`mb-2 border-l-2 border-linha ${nivel < 3 ? 'ml-1.5 pl-4' : 'pl-0'}`}>{F.map(f => ramo(f, nivel + 1))}</ul>}
      </li>
    )
  }
  const raizes = [...L.filter(m => !tem(m.mae)).sort(ordem).map(m => ramo(m, 0)), ...L.sort(ordem).map(m => ramo(m, 0))]
  return (
    <>
      <Cabeca titulo="Metas" />
      <div className="max-w-3xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {x.M.some(m => m.estado !== 'ativa') ? (
            <Escolha rotulo="Quais metas" valor={ver} opcoes={[['ativa', 'Ativas'], ['feita', 'Concluídas'], ['guardada', 'Arquivadas']]} muda={poeVer} />
          ) : (
            <span />
          )}
          <Botao jeito="cheio" onClick={() => poeCria({})}>
            <Plus size={18} aria-hidden /> Nova meta
          </Botao>
        </div>
        {!x.M.length ? (
          <Bloco titulo="Escreva do seu jeito">
            <p className="mb-3 text-ink2">A Mesa entende o que medir e acompanha sozinha pelos seus treinos, músicas, dinheiro, foco, Caderno ou planilhas.</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {IDEIAS.map(t => (
                <li key={t}>
                  <button type="button" onClick={() => poeCria({ nome: t })} className="min-h-12 w-full rounded-xl bg-suave px-4 text-left hover:bg-forte">
                    {t}
                  </button>
                </li>
              ))}
            </ul>
          </Bloco>
        ) : L.length ? (
          <ul className="mb-4">{raizes}</ul>
        ) : (
          <Nada>{ver === 'ativa' ? 'Nenhuma meta ativa agora.' : ver === 'feita' ? 'Nenhuma concluída ainda.' : 'Nada arquivado.'}</Nada>
        )}
        {trancadas > 0 && <p className="text-ink2">{trancadas === 1 ? 'Uma meta de dinheiro está escondida' : `${trancadas} metas de dinheiro estão escondidas`} pelo PIN. Abra o Dinheiro para ver.</p>}
        <Planilhas m="metas" />
      </div>
      {(cria || nova) && <EditarMeta m={cria ?? {}} x={x} aoFechar={() => (poeCria(null), nova && trocar('metas'))} aoCriar={id => ir('metas/' + id)} />}
    </>
  )
}

const mesFalado = (d: Dia) => maiuscula(new Intl.DateTimeFormat('pt-BR', { month: 'short' }).format(new Date(d + 'T12:00')).replace('.', ''))
function Uma({ m, x, hoje }: { m: Meta; x: TudoMetas; hoje: Dia }) {
  const cad = useCaderno()
  const [edita, poeEdita] = useState<Partial<Meta> | null>(null)
  const [anota, poeAnota] = useState(false)
  const [reparte, poeReparte] = useState(false)
  const [tarefa, abreTarefa] = useState<Rascunho | null>(null)
  const a = x.A.get(m.id)!
  const f = x.F.get(m.id)!
  const r = ritmo(m, a, hoje)
  const mae = x.M.find(o => o.id === m.mae)
  const F = filhas(m, x.M).filter(o => !x.A.get(o.id)!.trancada).sort((p, q) => (p.ini < q.ini ? -1 : 1))
  const T = tarefasDe(m, x.fonte).sort((p, q) => +(p.estado === 'feita') - +(q.estado === 'feita') || (p.vence ?? '9').localeCompare(q.vence ?? '9'))
  const H = x.fonte.habitos.H.filter(h => h.meta === m.id)
  const ativa = m.estado === 'ativa'
  const parada = diasParada(a, m, hoje, x.criada.get(m.id))
  // O gráfico anda pelo calendário: um ponto a cada tantos dias, com o valor que valia naquele dia
  const fim = a.fim < hoje ? a.fim : hoje
  const dias = diasEntre(a.ini, fim)
  const passo = Math.max(1, Math.ceil(dias / 30))
  const pontos: PontoG[] = []
  if (dias > 1 && (a.serie.length > 1 || (somada(m) && a.serie.length)))
    for (let i = dias % passo; i <= dias; i += passo) {
      const d = somaDias(a.ini, i)
      const v = a.serie.filter(s => s[0] <= d).at(-1)?.[1]
      if (v !== undefined || somada(m)) pontos.push({ k: d, nome: dataFalada(d), v: v ?? 0 })
    }
  // Meta que recomeça: como foram os períodos anteriores
  const antes: PontoG[] = []
  if (m.repete && !['marcos', 'musicas'].includes(m.medida)) {
    let d = a.ini
    for (let i = 0; i < 8; i++) {
      const w = janela(m, d)
      const v = andamento(m, x.M, x.fonte, d)
      antes.unshift({ k: w.ini, nome: m.alcance === 'semana' ? `Semana de ${w.ini.slice(8)}/${w.ini.slice(5, 7)}` : m.alcance === 'ano' ? w.ini.slice(0, 4) : `${mesFalado(w.ini)} de ${w.ini.slice(0, 4)}`, v: v.valor })
      d = somaDias(w.ini, -1)
    }
    while (antes.length && !antes[0]!.v) antes.shift()
  }
  const registros = m.medida === 'mao' ? x.fonte.L('m-progresso').filter(l => (l.v.meta as string[] | undefined)?.[0] === m.id).sort((p, q) => (textoDe(p.v.data) < textoDe(q.v.data) ? 1 : -1)) : []
  const curto = (v: number) => (m.medida === 'sobra' || m.medida === 'gasto' ? `R$ ${v.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}` : v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }))
  const cabe = (['trimestre', 'mes', 'semana'] as const).filter(p => diasEntre(hoje > a.ini ? hoje : a.ini, a.fim) + 1 > { trimestre: 95, mes: 32, semana: 8 }[p] && (p !== 'semana' || diasEntre(a.ini, a.fim) < 100))
  return (
    <>
      <Cabeca titulo={m.nome} />
      <div className="max-w-3xl">
        <p className="-mt-3 mb-4 text-ink2">
          {mae && (
            <>
              <a href={'#/metas/' + mae.id} className="inline-block min-h-8 py-1 font-semibold wrap-anywhere text-tinta underline underline-offset-4">
                {mae.nome}
              </a>
              <br />
            </>
          )}
          {NOME_MEDIDA[m.medida]}, de {dataCompleta(a.ini)} a {dataCompleta(a.fim)}
          {m.repete && `, recomeça ${m.alcance === 'semana' ? 'toda semana' : m.alcance === 'mes' ? 'todo mês' : 'todo ' + m.alcance}`}
        </p>
        <div className="vidro mb-4 px-4 py-4">
          <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
            <b className="font-tit text-[clamp(22px,6vw,30px)] leading-tight wrap-anywhere tabular-nums">{resumo(m, a)}</b>
            <span className="text-lg font-semibold tabular-nums">{pctFalado(m, a)}</span>
          </p>
          <Barra m={m} a={a} hoje={hoje} grande />
          <p className="mt-2 flex flex-wrap items-center gap-2">
            <Etiqueta f={f} />
            <span className="min-w-0 wrap-anywhere">
              {f === 'parada' && `Sem andar há ${parada} dias. `}
              {f === 'passou' && `Terminou ${diaRelativo(a.fim, hoje)}. `}
              {r?.diz}
              {r?.atras && m.medida !== 'gasto' && ' Está atrás do ritmo.'}
            </span>
          </p>
        </div>
        <p className="mb-4 flex flex-wrap gap-2">
          {f === 'chegou' && (
            <Botao jeito="cheio" onClick={() => encerrar(m, 'feita', hoje)}>
              <Check size={18} aria-hidden /> Concluir
            </Botao>
          )}
          {ativa && m.medida === 'mao' && (
            <Botao jeito={f === 'chegou' ? 'leve' : 'cheio'} onClick={() => poeAnota(true)}>
              <Plus size={18} aria-hidden /> Anotar
            </Botao>
          )}
          {f === 'passou' && <Botao onClick={() => prorrogar(m, hoje)}>Dar mais prazo</Botao>}
          <Botao onClick={() => poeEdita(m)}>
            <Pencil size={17} aria-hidden /> Mudar
          </Botao>
          {ativa && !m.repete && cabe.length > 0 && a.pct < 1 && somada(m) && (
            <Botao onClick={() => poeReparte(true)}>
              <Split size={17} aria-hidden /> Repartir
            </Botao>
          )}
          {ativa && f !== 'chegou' && !m.repete && <Botao onClick={() => encerrar(m, 'feita', hoje)}>Concluir</Botao>}
          {ativa ? <Botao onClick={() => encerrar(m, 'guardada', hoje)}>Arquivar</Botao> : <Botao onClick={() => reabrir(m)}>Reabrir</Botao>}
        </p>
        {pontos.length > 1 && (
          <div className="vidro mb-4 p-4">
            <Tracado P={pontos} forma="linha" titulo="Como andou" fala={v => falar(m, v)} curto={curto} rotulo={p => `${p.k.slice(8)}/${p.k.slice(5, 7)}`} colunas={['Dia', 'Valor']} deZero={!(m.medida === 'mao' && m.cfg.de)} />
          </div>
        )}
        {antes.length > 1 && (
          <div className="vidro mb-4 p-4">
            <Tracado P={antes} forma="barras" titulo={`${m.alcance === 'semana' ? 'Semanas' : m.alcance === 'mes' ? 'Meses' : m.alcance === 'ano' ? 'Anos' : 'Trimestres'} anteriores e ${m.alcance === 'semana' ? 'esta' : 'este'}`} fala={v => falar(m, v)} curto={curto} rotulo={p => (m.alcance === 'semana' ? `${p.k.slice(8)}/${p.k.slice(5, 7)}` : m.alcance === 'ano' ? p.k.slice(0, 4) : mesFalado(p.k))} colunas={['Período', 'Valor']} />
          </div>
        )}
        {registros.length > 0 && (
          <details className="vidro mb-4 px-4 py-1">
            <summary className="flex min-h-11 items-center text-xl font-bold">O que você anotou<Seta /></summary>
            <ul>
              {registros.slice(0, 60).map(l => (
                <li key={l.id} className="flex min-h-12 items-center gap-3 border-b border-linha last:border-0">
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    {maiuscula(diaRelativo(textoDe(l.v.data), hoje))}
                    {textoDe(l.v.nota) && <span className="block text-[14.5px] text-ink2">{textoDe(l.v.nota)}</span>}
                  </span>
                  <b className="tabular-nums">{falar(m, numeroDe(l.v.valor) ?? 0)}</b>
                  <SoIcone rotulo={`Excluir a anotação de ${diaRelativo(textoDe(l.v.data), hoje)}`} onClick={() => fazer(excluir('linhas', l.id), 'Foi para a lixeira.')}>
                    <Trash2 size={19} aria-hidden />
                  </SoIcone>
                </li>
              ))}
            </ul>
          </details>
        )}
        <Bloco
          titulo="Metas menores"
          acao={
            ativa && (
              <Botao onClick={() => poeEdita({ mae: m.id, ...(m.alcance !== 'livre' && { alcance: ({ ano: 'trimestre', trimestre: 'mes', mes: 'semana', semana: 'semana' } as const)[m.alcance] }) })}>
                <Plus size={18} aria-hidden /> Meta
              </Botao>
            )
          }
        >
          {F.length ? F.map(o => <LinhaMeta key={o.id} m={o} a={x.A.get(o.id)!} f={x.F.get(o.id)!} hoje={hoje} parada={diasParada(x.A.get(o.id)!, o, hoje, x.criada.get(o.id))} />) : <Nada>Uma meta grande fica mais fácil em pedaços: do ano para o trimestre, o mês e a semana.</Nada>}
        </Bloco>
        <Bloco
          titulo="Tarefas"
          acao={
            ativa && (
              <Botao onClick={() => abreTarefa({ meta: m.id })}>
                <Plus size={18} aria-hidden /> Tarefa
              </Botao>
            )
          }
        >
          {T.length ? (
            <ul>
              {T.slice(0, 50).map(t => (
                <LinhaTarefa key={t.id} t={t} hoje={hoje} mats={cad?.mats ?? []} abre={abreTarefa} />
              ))}
            </ul>
          ) : (
            <Nada>Nenhuma tarefa ligada a esta meta.</Nada>
          )}
        </Bloco>
        {H.length > 0 && (
          <Bloco titulo="Hábitos">
            <ul>
              {H.map(h => {
                const c = constancia(h, x.fonte.habitos.R.get(h.id)!, x.fonte.habitos.G, a.ini, fim, hoje)
                return (
                  <li key={h.id} className="border-b border-linha last:border-0">
                    <a href={'#/habitos/' + h.id} className="flex min-h-13 items-center justify-between gap-3 py-1.5">
                      <span className="min-w-0 wrap-anywhere">
                        <CornerDownRight size={16} aria-hidden className="mr-1.5 inline text-ink2" />
                        {h.nome}, {quandoFalado(h)}
                      </span>
                      <span className="flex-none font-semibold tabular-nums">{c.devia ? `${Math.round((100 * c.fez) / c.devia)}%` : 'sem dados'}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </Bloco>
        )}
        {m.notas && (
          <Bloco titulo="Observações">
            <p className="whitespace-pre-wrap wrap-anywhere">{m.notas}</p>
          </Bloco>
        )}
        <p className="flex flex-wrap items-center justify-between gap-2">
          <Botao onClick={() => ir('metas')}>Todas as metas</Botao>
          <Botao jeito="risco" onClick={() => (ir('metas'), fazer(excluir('linhas', m.id), 'A meta foi para a lixeira.'))}>
            <Trash2 size={18} aria-hidden /> Excluir
          </Botao>
        </p>
      </div>
      {edita && <EditarMeta m={edita} x={x} aoFechar={() => poeEdita(null)} />}
      {anota && <Anotar m={m} valor={a.valor} registros={registros} hoje={hoje} aoFechar={() => poeAnota(false)} />}
      {tarefa && <Editar t={tarefa} hoje={hoje} aoFechar={() => abreTarefa(null)} />}
      {reparte && (
        <Dialogo titulo="Repartir a meta" aoFechar={() => poeReparte(false)}>
          <p className="mb-4 text-ink2">O que falta é dividido por igual. Cada pedaço vira uma meta menor, e dá para ajustar depois.</p>
          <ul className="grid gap-2">
            {cabe.map(p => {
              const P = repartir(m, p, a, hoje)
              return (
                <li key={p}>
                  <button
                    type="button"
                    className="min-h-14 w-full rounded-xl bg-suave px-4 py-2 text-left hover:bg-forte"
                    onClick={async () => {
                      const ok = await fazer(gravar(P.map(q => novaLinhaDe('m-metas', { ...celulasDaMeta({ ...m, ...q, alcance: p, repete: false, mae: m.id, notas: '' }), estado: 'ativa' }))), `${P.length} metas criadas.`)
                      if (ok) poeReparte(false)
                    }}
                  >
                    <b className="block font-semibold">{{ trimestre: 'Por trimestre', mes: 'Por mês', semana: 'Por semana' }[p]}</b>
                    <span className="text-ink2">
                      {P.length} metas de {falar(m, P[0]!.alvo)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Dialogo>
      )}
    </>
  )
}

export function Anotar({ m, valor, registros, hoje, aoFechar }: { m: Meta; valor: number; registros: Linha[]; hoje: Dia; aoFechar: () => void }) {
  const [t, poe] = useState('')
  const [jeito, poeJeito] = useState<'mais' | 'total'>(m.cfg.de ? 'total' : 'mais')
  const [dia, poeDia] = useState(hoje)
  const [nota, poeNota] = useState('')
  const n = parseFloat(t.replace(/\.(?=\d{3})/g, '').replace(',', '.'))
  const v = jeito === 'mais' ? Math.round((valor + n) * 1000) / 1000 : n
  return (
    <Dialogo titulo={`Anotar em ${m.nome}`} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (Number.isFinite(v) && (await fazer(jeito === 'mais' ? somarEm(m, dia || hoje, n, registros, nota) : anotar(m, dia || hoje, v, nota), jeito === 'mais' || dia === hoje ? `Agora são ${falar(m, v)}.` : 'Anotado.'))) aoFechar()
        }}
      >
        <Escolha rotulo="Como anotar" valor={jeito} opcoes={[['mais', 'Somar mais'], ['total', 'Dizer o total']]} muda={poeJeito} />
        <div className="grid grid-cols-2 gap-3">
          <Rotulo t={`${jeito === 'mais' ? 'Quanto a mais' : 'Total de agora'}${m.unid ? ` (${m.unid})` : ''}`}>
            <input data-foco required className="campo text-xl! font-semibold tabular-nums" inputMode="decimal" maxLength={12} value={t} onChange={e => poe(e.target.value)} />
          </Rotulo>
          <Rotulo t="Dia">
            <input type="date" className="campo" max={hoje} value={dia} onChange={e => poeDia(e.target.value)} />
          </Rotulo>
        </div>
        {Number.isFinite(v) && jeito === 'mais' && (
          <p className="text-ink2">
            De {falar(m, valor)} para {falar(m, v)}, de {falar(m, m.alvo)}.
          </p>
        )}
        <Rotulo t="Observação">
          <input className="campo" maxLength={300} value={nota} onChange={e => poeNota(e.target.value)} />
        </Rotulo>
        <footer className="flex justify-end">
          <Botao type="submit" jeito="cheio" disabled={!Number.isFinite(n)}>
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

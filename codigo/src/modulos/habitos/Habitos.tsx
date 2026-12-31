import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { ir, trocar } from '../../app/rota'
import { dataCurta, dataFalada, diaRelativo, segunda, somaDias, type Dia } from '../../dados/datas'
import { excluir, gravar, type Mudanca } from '../../dados/gravar'
import { Bloco, Botao, Dialogo, Nada, Rotulo, SoIcone, Seta } from '../../ui/ui'
import { useMetasAtivas, useModulo } from '../nucleo/ganchos'
import { celulas, garantir, novaLinhaDe } from '../nucleo/modulo'
import { Numeros, Passador, Planilhas } from '../nucleo/pecas'
import { AUTOS, constancia, descansa, parteDoDia, pausa, quandoFalado, bateu, esperado, sequencia, type Folga, type Habito } from './contas'
import { criarHabito, EditarHabito, SUGESTOES } from './Editar'
import { Mapa, type NoMapa } from './Mapa'
import { num, parcial, Quadrado, Quanto } from './Marcar'
import { useHabitos, type TudoHabitos } from './usar'

const seguidos = (q: { agora: number; un: 'dia' | 'semana' }, n = q.agora) => `${n} ${q.un === 'dia' ? (n === 1 ? 'dia' : 'dias') : n === 1 ? 'semana' : 'semanas'}`
const daSemana = (seg: Dia) => Array.from({ length: 7 }, (_, i) => somaDias(seg, i))
export function Habitos({ arg }: { arg: string }) {
  const pronto = useModulo('habitos')
  const x = useHabitos()
  const hoje = useHoje()
  if (!pronto || !x) return <Cabeca titulo="Hábitos" />
  const h = arg && arg !== 'novo' ? x.H.find(h => h.id === arg) : undefined
  return h ? <Um key={h.id} h={h} x={x} hoje={hoje} /> : <Todos x={x} hoje={hoje} novo={arg === 'novo'} />
}

function Todos({ x, hoje, novo }: { x: TudoHabitos; hoje: Dia; novo: boolean }) {
  const [seg, poeSeg] = useState(segunda(hoje))
  const [cria, poeCria] = useState<Partial<Habito> | null>(null)
  const [descanso, poeDescanso] = useState<Folga | 'novo' | null>(null)
  const [quanto, poeQuanto] = useState<{ h: Habito; d: Dia } | null>(null)
  const metas = useMetasAtivas()
  const ativos = x.H.filter(h => !pausa(h, x.G))
  const parados = x.H.filter(h => pausa(h, x.G))
  const faltam = SUGESTOES.filter(s => !x.H.some(h => (s.auto && h.auto === s.auto) || h.nome.toLowerCase() === s.nome.toLowerCase()))
  const planos = x.G.filter(g => g.de && g.ate && g.ate >= hoje).sort((a, b) => (a.de < b.de ? -1 : 1))
  const partes = useMemo(() => new Map<Dia, NoMapa>(), [x, hoje])
  const doDia = (d: Dia): NoMapa => {
    let z = partes.get(d)
    if (!z) {
      const v = parteDoDia(x.H, x.R, x.G, d)
      const feitos = x.H.filter(h => bateu(h, x.R.get(h.id)!, d))
      const todos = x.H.length > 0 && x.H.every(h => descansa(h, x.G, d))
      const faltou = x.H.filter(h => h.jeito !== 'vezes' && esperado(h, x.G, d) && !feitos.includes(h))
      const diz = feitos.length ? `${feitos.map(h => h.nome).join(', ')}.${faltou.length ? ` ${d === hoje ? 'Falta' : 'Faltou'} ${faltou.map(h => h.nome).join(', ')}.` : ''}` : todos ? 'descanso.' : faltou.length ? (d === hoje ? `falta ${faltou.map(h => h.nome).join(', ')}.` : 'nenhum hábito feito.') : 'nada era esperado.'
      partes.set(d, (z = { v, descanso: todos, diz }))
    }
    return z
  }
  const sugestoes = faltam.length > 0 && (
    <div>
      <p className="mb-2 text-ink2">Um toque e o hábito começa hoje. Depois dá para mudar.</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {faltam.map(s => (
          <li key={s.nome}>
            <button type="button" onClick={() => criarHabito(s, hoje)} className="flex min-h-14 w-full items-center gap-3 rounded-xl bg-suave px-4 py-2 text-left hover:bg-forte">
              <Plus size={20} aria-hidden className="flex-none text-tinta" />
              <span>
                <span className="block font-semibold">{s.nome}</span>
                <span className="block text-[14.5px] text-ink2">
                  {[quandoFalado({ jeito: 'todo', dias: [], vezes: 1, ...s }), s.quanto && `${s.quanto} ${s.unid}`, s.auto && 'marca sozinho'].filter(Boolean).join(', ')}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
  return (
    <>
      <Cabeca titulo="Hábitos" />
      <div className="max-w-3xl">
        {!x.H.length ? (
          <>
            <Botao jeito="cheio" className="mb-6" onClick={() => poeCria({})}>
              <Plus size={18} aria-hidden /> Criar um hábito
            </Botao>
            <Bloco titulo="Ou comece por um destes">{sugestoes || <Nada>Nenhuma sugestão.</Nada>}</Bloco>
          </>
        ) : (
          <>
            <Passador
              titulo={seg === segunda(hoje) ? 'Esta semana' : `Semana de ${dataCurta(seg)}`}
              antes="Semana anterior"
              depois="Próxima semana"
              vai={d => poeSeg(s => { const n = somaDias(s, 7 * d); return n > segunda(hoje) ? s : n })}
            >
              <Botao jeito="cheio" className="ml-auto" onClick={() => poeCria({})}>
                <Plus size={18} aria-hidden /> Novo
              </Botao>
            </Passador>
            <ul className="mb-4">
              {ativos.map(h => {
                const q = sequencia(h, x.R.get(h.id)!, x.G, hoje)
                return (
                  <li key={h.id} className="vidro mb-3 px-4 pt-2 pb-4">
                    <button type="button" onClick={() => ir('habitos/' + h.id)} className="mb-2 flex min-h-11 w-full items-center justify-between gap-3 text-left">
                      <span className="min-w-0">
                        <span className="block text-lg font-semibold wrap-anywhere">{h.nome}</span>
                        <span className="block text-[14.5px] text-ink2">{[quandoFalado(h), h.quanto && `${num(h.quanto)}${h.unid ? ' ' + h.unid : ''}`, h.auto && `marca sozinho por ${AUTOS[h.auto].nome}`].filter(Boolean).join(', ')}</span>
                      </span>
                      <span className="flex-none text-right">
                        <b className="block font-tit text-xl leading-tight tabular-nums">{seguidos(q)}</b>
                        <span className="text-[14.5px] text-ink2">{(q.un === 'dia' ? 'seguido' : 'seguida') + (q.agora === 1 ? '' : 's')}</span>
                      </span>
                    </button>
                    <div className="grid grid-cols-7 gap-1.5">
                      {daSemana(seg).map(d => (
                        <Quadrado key={d} h={h} d={d} hoje={hoje} x={x} quanto={d => poeQuanto({ h, d })} />
                      ))}
                    </div>
                  </li>
                )
              })}
              {!ativos.length && <Nada>Todos os hábitos estão em pausa.</Nada>}
            </ul>
            <Mapa titulo="Constância" hoje={hoje} dia={doDia} />
            <Bloco
              titulo="Descanso planejado"
              acao={
                <Botao onClick={() => poeDescanso('novo')}>
                  <Plus size={18} aria-hidden /> Planejar
                </Botao>
              }
            >
              {planos.length ? (
                <ul>
                  {planos.map(g => (
                    <li key={g.id} className="border-b border-linha last:border-0">
                      <button type="button" onClick={() => poeDescanso(g)} className="min-h-13 w-full py-2 text-left">
                        <span className="block font-semibold">{g.de === g.ate ? dataFalada(g.de) : `${dataCurta(g.de)} a ${dataCurta(g.ate!)}`}</span>
                        <span className="block text-[14.5px] text-ink2 wrap-anywhere">{[g.motivo, g.habito ? `só ${x.H.find(h => h.id === g.habito)?.nome ?? 'um hábito'}` : 'todos os hábitos'].filter(Boolean).join(', ')}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <Nada>Vai viajar ou tirar um dia? Marque aqui e nenhuma sequência se quebra.</Nada>
              )}
            </Bloco>
            {parados.length > 0 && (
              <Bloco titulo="Em pausa">
                <ul>
                  {parados.map(h => (
                    <li key={h.id} className="flex min-h-13 items-center justify-between gap-3 border-b border-linha py-1 last:border-0">
                      <button type="button" onClick={() => ir('habitos/' + h.id)} className="min-h-11 min-w-0 flex-1 text-left wrap-anywhere">
                        {h.nome}
                      </button>
                      <Botao onClick={() => retomar(h, x.G, hoje)}>Retomar</Botao>
                    </li>
                  ))}
                </ul>
              </Bloco>
            )}
            {sugestoes && (
              <details className="vidro mb-4 px-4 py-1">
                <summary className="flex min-h-11 items-center text-xl font-bold">Sugestões<Seta /></summary>
                <div className="pt-2">{sugestoes}</div>
              </details>
            )}
          </>
        )}
        <Planilhas m="habitos" />
      </div>
      {(cria || novo) && <EditarHabito h={cria ?? {}} hoje={hoje} metas={metas} aoFechar={() => (poeCria(null), novo && trocar('habitos'))} />}
      {descanso && <Descanso g={descanso === 'novo' ? undefined : descanso} H={x.H} hoje={hoje} aoFechar={() => poeDescanso(null)} />}
      {quanto && <Quanto h={quanto.h} d={quanto.d} hoje={hoje} x={x} aoFechar={() => poeQuanto(null)} />}
    </>
  )
}

export const pausar = async (h: Habito, hoje: Dia) => {
  await garantir('habitos')
  return fazer(gravar([novaLinhaDe('m-folgas', { de: hoje, habito: [h.id], motivo: 'Pausa' })]), `${h.nome} está em pausa.`)
}
/** A pausa vira um descanso que terminou ontem; se começou hoje, some */
export const retomar = (h: Habito, G: Folga[], hoje: Dia) =>
  fazer(
    gravar(G.filter(g => g.habito === h.id && !g.ate).map((g): Mudanca => (g.de < hoje ? celulas(g.id, { ate: somaDias(hoje, -1) }) : { tabela: 'linhas', id: g.id, campos: { lixo: Date.now() } }))),
    `${h.nome} voltou.`,
  )

function Um({ h, x, hoje }: { h: Habito; x: TudoHabitos; hoje: Dia }) {
  const [edita, poeEdita] = useState(false)
  const [quanto, poeQuanto] = useState<Dia | null>(null)
  const metas = useMetasAtivas()
  const F = x.R.get(h.id)!
  const q = sequencia(h, F, x.G, hoje)
  const c = constancia(h, F, x.G, somaDias(hoje, -29), hoje, hoje)
  const parado = pausa(h, x.G)
  const seg = segunda(hoje)
  const meta = metas.find(m => m.id === h.meta)
  return (
    <>
      <Cabeca titulo={h.nome} sobre={[quandoFalado(h), h.quanto && `${num(h.quanto)}${h.unid ? ' ' + h.unid : ''} por dia`, h.auto && `marca sozinho por ${AUTOS[h.auto].nome}`].filter(Boolean).join(', ')} />
      <div className="max-w-3xl">
        <p className="mb-6 flex flex-wrap gap-2">
          <Botao onClick={() => ir('habitos')}>Todos os hábitos</Botao>
          <Botao onClick={() => poeEdita(true)}>
            <Pencil size={17} aria-hidden /> Mudar
          </Botao>
          <Botao onClick={() => (parado ? retomar(h, x.G, hoje) : pausar(h, hoje))}>{parado ? 'Retomar' : 'Pausar'}</Botao>
        </p>
        <Numeros
          L={[
            ['Sequência', seguidos(q)],
            ['Melhor', seguidos(q, q.melhor)],
            ['Últimos 30 dias', c.devia ? `${Math.round((100 * c.fez) / c.devia)}%` : 'sem dados'],
          ]}
        />
        {[seg, somaDias(seg, -7)].map((s, i) => (
          <section key={s} className="vidro mb-4 px-4 pt-2.5 pb-4">
            <h2 className="mb-1.5 font-sans text-[15px] font-semibold text-ink2">{i ? 'Semana passada' : 'Esta semana'}</h2>
            <div className="grid grid-cols-7 gap-1.5">
              {daSemana(s).map(d => (
                <Quadrado key={d} h={h} d={d} hoje={hoje} x={x} quanto={poeQuanto} />
              ))}
            </div>
          </section>
        ))}
        <div>
          <Mapa
            titulo="Constância"
            hoje={hoje}
            inteiro={!h.quanto}
            dia={d => {
              const sim = bateu(h, F, d)
              const n = F.get(d) ?? 0
              const folga = descansa(h, x.G, d)
              const devia = h.jeito !== 'vezes' && d !== hoje && esperado(h, x.G, d)
              return {
                v: sim ? 1 : h.quanto && n ? Math.min(0.75, n / h.quanto) : devia ? 0 : null,
                descanso: folga,
                diz: h.quanto && n ? `${parcial(h, d, x)}.` : sim ? 'feito.' : folga ? 'descanso.' : d < h.ini ? 'antes de começar.' : devia ? 'não feito.' : d === hoje ? 'ainda dá tempo.' : 'não era dia.',
              }
            }}
          />
        </div>
        {(meta || h.notas) && (
          <p className="vidro mb-4 px-4 py-3 whitespace-pre-wrap wrap-anywhere">
            {meta && (
              <a href={'#/metas/' + meta.id} className="mb-2 block font-semibold text-tinta underline underline-offset-4">
                Ajuda na meta {meta.nome}
              </a>
            )}
            {h.notas}
          </p>
        )}
        <Botao jeito="risco" onClick={() => (ir('habitos'), fazer(excluir('linhas', h.id), 'O hábito foi para a lixeira.'))}>
          <Trash2 size={18} aria-hidden /> Excluir o hábito
        </Botao>
      </div>
      {edita && <EditarHabito h={h} hoje={hoje} metas={metas} aoFechar={() => poeEdita(false)} />}
      {quanto && <Quanto h={h} d={quanto} hoje={hoje} x={x} aoFechar={() => poeQuanto(null)} />}
    </>
  )
}

function Descanso({ g, H, hoje, aoFechar }: { g?: Folga; H: Habito[]; hoje: Dia; aoFechar: () => void }) {
  const [de, poeDe] = useState(g?.de ?? hoje)
  const [ate, poeAte] = useState(g?.ate ?? g?.de ?? hoje)
  const [so, poeSo] = useState(g?.habito ?? '')
  const [motivo, poeMotivo] = useState(g?.motivo ?? '')
  const fim = ate < de ? de : ate
  return (
    <Dialogo titulo={g ? 'Descanso' : 'Planejar descanso'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (!de) return
          const v = { de, ate: fim || de, habito: so ? [so] : undefined, motivo: motivo.trim() || undefined }
          await garantir('habitos')
          if (await fazer(gravar([g ? celulas(g.id, v) : novaLinhaDe('m-folgas', v)]), g ? undefined : `Descanso ${de === v.ate ? diaRelativo(de, hoje) : `de ${dataCurta(de)} a ${dataCurta(v.ate)}`}, guardado.`)) aoFechar()
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Rotulo t="De">
            <input type="date" required className="campo" value={de} onChange={e => poeDe(e.target.value)} />
          </Rotulo>
          <Rotulo t="Até">
            <input type="date" required className="campo" min={de} value={fim} onChange={e => poeAte(e.target.value)} />
          </Rotulo>
        </div>
        <Rotulo t="Vale para">
          <select className="campo" value={so} onChange={e => poeSo(e.target.value)}>
            <option value="">Todos os hábitos</option>
            {H.map(h => (
              <option key={h.id} value={h.id}>
                Só {h.nome}
              </option>
            ))}
          </select>
        </Rotulo>
        <Rotulo t="Motivo">
          <input className="campo" maxLength={200} value={motivo} onChange={e => poeMotivo(e.target.value)} />
        </Rotulo>
        <footer className="flex items-center justify-between gap-3">
          {g ? (
            <SoIcone rotulo="Excluir este descanso" className="text-alerta!" onClick={() => (aoFechar(), fazer(excluir('linhas', g.id), 'Descanso excluído.'))}>
              <Trash2 size={20} aria-hidden />
            </SoIcone>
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

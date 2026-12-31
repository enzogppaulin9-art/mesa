import { CalendarPlus, Check, Trophy } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { ir, trocar } from '../../app/rota'
import { dataCurta, diaDaSemana, diaRelativo, somaDias } from '../../dados/datas'
import type { Tarefa, Valor } from '../../dados/esquema'
import { excluir, gravar, type Mudanca } from '../../dados/gravar'
import { quantos } from '../../motor/texto'
import { Tracado } from '../../ui/graficos'
import { Botao, Lista, Nada, Rotulo } from '../../ui/ui'
import { textoDe } from '../nucleo/modulo'
import { Fichas } from '../nucleo/pecas'
import { ordem } from '../tarefas/acoes'
import { Editar, type Rascunho } from '../tarefas/Editar'
import { LinhaMeta } from '../metas/Barra'
import { diasParada, type Meta } from '../metas/medidas'
import { Anotar } from '../metas/Metas'
import { encerrar, prorrogar, type TudoMetas } from '../metas/usar'
import { idSemana, MEDIDORES, somar, vitorias, type Dados, type Soma } from './contas'
import { depoisDe, guardarSemana } from './usar'

const PASSOS = ['Vitórias', 'Números', 'Atrasadas', 'Metas', 'Reflexão']
type X = Dados & { x?: TudoMetas }

export function Rever({ seg, passo, x }: { seg: string; passo: number; x: X }) {
  const { hoje } = x
  const l = x.L('m-semanas').find(l => l.id === idSemana(seg))
  // O que se escreve fica guardado sozinho: fechar no meio não perde nada
  const [v, poeV] = useState<Record<string, string>>(() => Object.fromEntries(['vitorias', 'reflexao', 'como', 'p1', 'p2', 'p3'].map(k => [k, textoDe(l?.v[k])])))
  const pendente = useRef<Record<string, Valor | undefined>>({})
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined)
  const solta = useCallback(async () => {
    clearTimeout(relogio.current)
    const p = pendente.current
    pendente.current = {}
    if (Object.keys(p).length) await fazer(guardarSemana(seg, p))
  }, [seg])
  useEffect(() => {
    const some = () => document.visibilityState === 'hidden' && void solta()
    document.addEventListener('visibilitychange', some)
    return () => {
      document.removeEventListener('visibilitychange', some)
      void solta()
    }
  }, [solta])
  const escreve = (k: string, t: string) => {
    poeV(a => ({ ...a, [k]: t }))
    pendente.current[k] = t.trim() ? t : undefined
    clearTimeout(relogio.current)
    relogio.current = setTimeout(solta, 300)
  }
  const vai = (n: number) => (void solta(), ir(`semana/rever-${seg}/${n}`))
  const alvo = depoisDe(seg, hoje)

  const conclui = async () => {
    await solta()
    const s = somar(x, seg, somaDias(seg, 6))
    if (!(await fazer(guardarSemana(seg, { feita: hoje, tarefas: s.tarefas, treinos: s.treinos, km: s.km, foco: s.foco, cartoes: s.cartoes, habitos: s.habitos ?? undefined })))) return
    // Cada prioridade vira uma tarefa. O id fixo evita repetir se a revisão for aberta de novo
    const M: Mudanca[] = ['p1', 'p2', 'p3'].flatMap((k, i): Mudanca[] => {
      const id = `${idSemana(seg)}-${i + 1}`
      const ja = x.tarefas.find(t => t.id === id)
      const titulo = v[k]?.trim().slice(0, 300)
      if (!titulo || ja?.titulo === titulo) return []
      return [{ tabela: 'tarefas', id, campos: ja ? { titulo } : { titulo, estado: 'aberta', vence: alvo, lixo: undefined } }]
    })
    if (await fazer(gravar(M), `Semana revista.${M.length ? ` ${quantos(M.length, 'prioridade virou tarefa', 'prioridades viraram tarefas')} para ${diaRelativo(alvo, hoje)}.` : ''}`)) trocar('semana')
  }
  return (
    <>
      <Cabeca titulo={PASSOS[passo - 1]!} sobre={`Semana de ${dataCurta(seg)} a ${dataCurta(somaDias(seg, 6))}`} />
      <nav aria-label="Passos da revisão" className="mb-7 max-w-3xl">
        <ol className="grid grid-cols-5 gap-1.5">
          {PASSOS.map((n, i) => (
            <li key={n}>
              <button type="button" aria-label={`Passo ${i + 1} de 5: ${n}`} aria-current={i + 1 === passo ? 'step' : undefined} onClick={() => vai(i + 1)} className="flex min-h-11 w-full items-center">
                <span className={`h-2 w-full rounded-full ${i + 1 <= passo ? 'bg-acento' : 'bg-forte'}`} />
              </button>
            </li>
          ))}
        </ol>
        <p className="-mt-1 text-[15px] text-ink2">Passo {passo} de 5</p>
      </nav>
      <div className="max-w-3xl">
        {passo === 1 && <Vitorias x={x} seg={seg} texto={v.vitorias!} escreve={t => escreve('vitorias', t)} />}
        {passo === 2 && <EmNumeros x={x} seg={seg} />}
        {passo === 3 && <Atrasadas x={x} />}
        {passo === 4 && <Paradas x={x} />}
        {passo === 5 && (
          <div className="grid gap-6">
            <Fichas rotulo="Como foi a semana" valor={v.como || undefined} opcoes={[{ id: 'boa', nome: 'Boa' }, { id: 'normal', nome: 'Normal' }, { id: 'dificil', nome: 'Difícil' }]} muda={c => escreve('como', c ?? '')} />
            <Rotulo t="O que você leva desta semana">
              <textarea className="campo" rows={4} maxLength={5000} value={v.reflexao} onChange={e => escreve('reflexao', e.target.value)} />
            </Rotulo>
            <fieldset>
              <legend className="text-xl font-bold">O que importa na próxima</legend>
              <p className="mt-1 mb-3 text-ink2">Até três. Cada uma vira uma tarefa para {diaRelativo(alvo, hoje) === 'hoje' ? 'hoje' : dataCurta(alvo)}.</p>
              <div className="grid gap-2">
                {['p1', 'p2', 'p3'].map((k, i) => (
                  <input key={k} aria-label={`Prioridade ${i + 1}`} className="campo" maxLength={300} value={v[k]} onChange={e => escreve(k, e.target.value)} />
                ))}
              </div>
            </fieldset>
          </div>
        )}
        <footer className="mt-9 flex justify-between gap-3">
          <Botao onClick={() => (passo > 1 ? vai(passo - 1) : (void solta(), ir('semana')))}>{passo > 1 ? 'Voltar' : 'Sair'}</Botao>
          {passo < 5 ? (
            <Botao jeito="cheio" onClick={() => vai(passo + 1)}>
              Próximo: {PASSOS[passo]!.toLowerCase()}
            </Botao>
          ) : (
            <Botao jeito="cheio" onClick={conclui}>
              <Check size={18} aria-hidden /> Concluir a revisão
            </Botao>
          )}
        </footer>
      </div>
    </>
  )
}

function Vitorias({ x, seg, texto, escreve }: { x: X; seg: string; texto: string; escreve: (t: string) => void }) {
  const V = vitorias(x, seg)
  return (
    <>
      {V.length ? (
        <ul className="mb-8">
          {V.map(v => (
            <li key={v.k} className="flex gap-3.5 border-b border-linha py-3 last:border-0">
              <Trophy size={22} aria-hidden className="mt-0.5 flex-none text-tinta" />
              <span className="min-w-0">
                <span className="block text-lg font-semibold wrap-anywhere">{v.diz}</span>
                {v.mais && <span className="block text-ink2 wrap-anywhere">{v.mais}</span>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-6 text-ink2">Nada registrado nesta semana. O que deu certo fora do app também vale: escreva embaixo.</p>
      )}
      <Rotulo t="Mais alguma?">
        <textarea className="campo" rows={3} maxLength={5000} value={texto} onChange={e => escreve(e.target.value)} />
      </Rotulo>
    </>
  )
}

/** Mais é melhor em tudo, menos nos gastos: aqui só se diz a diferença, sem julgar */
const diferenca = (m: (typeof MEDIDORES)[number], a: Soma, b: Soma) => {
  const d = (a[m.k] ?? 0) - (b[m.k] ?? 0)
  if (a[m.k] === null || b[m.k] === null) return ''
  if (!d) return 'igual'
  if (m.k === 'habitos') return `${Math.abs(d)} pontos a ${d > 0 ? 'mais' : 'menos'}`
  return `${(m.k === 'tarefas' || m.k === 'treinos' || m.k === 'praticas' || m.k === 'cartoes' ? Math.abs(d).toLocaleString('pt-BR') : m.fala(Math.abs(Math.round(d * 100) / 100)))} a ${d > 0 ? 'mais' : 'menos'}`
}
function EmNumeros({ x, seg }: { x: X; seg: string }) {
  const a = somar(x, seg, somaDias(seg, 6))
  const b = somar(x, somaDias(seg, -7), somaDias(seg, -1))
  const L = MEDIDORES.filter(m => a[m.k] || b[m.k])
  const G = new Map<string, number>()
  for (const l of x.L('m-focos')) if (textoDe(l.v.data) >= seg && textoDe(l.v.data) <= somaDias(seg, 6)) G.set(textoDe(l.v.sobre) || 'Sem assunto', (G.get(textoDe(l.v.sobre) || 'Sem assunto') ?? 0) + (typeof l.v.min === 'number' ? l.v.min : 0))
  const foco = MEDIDORES.find(m => m.k === 'foco')!
  if (!L.length) return <Nada>Ainda não há números nesta semana nem na anterior. Eles vêm sozinhos de tarefas, treinos, foco, hábitos, músicas, dinheiro e do Caderno.</Nada>
  return (
    <>
      <table className="mb-9 w-full text-left">
        <thead>
          <tr className="border-b border-linha text-ink2">
            <th className="py-2 pr-3 font-semibold">
              <span className="sr-only">O quê</span>
            </th>
            <th className="py-2 pr-3 text-right font-semibold">Nesta</th>
            <th className="py-2 text-right font-semibold">Na anterior</th>
          </tr>
        </thead>
        <tbody>
          {L.map(m => (
            <tr key={m.k} className="border-b border-linha align-top last:border-0">
              <th scope="row" className="py-3 pr-3 font-normal">
                {m.nome}
              </th>
              <td className="py-3 pr-3 text-right">
                <b className="font-tit text-lg tabular-nums">{a[m.k] === null ? '–' : m.k === 'tarefas' || m.k === 'treinos' || m.k === 'praticas' || m.k === 'cartoes' ? a[m.k]!.toLocaleString('pt-BR') : m.fala(a[m.k]!)}</b>
                <span className="block text-[14.5px] text-ink2">{diferenca(m, a, b)}</span>
              </td>
              <td className="py-3 text-right text-ink2 tabular-nums">{b[m.k] === null ? '–' : m.k === 'tarefas' || m.k === 'treinos' || m.k === 'praticas' || m.k === 'cartoes' ? b[m.k]!.toLocaleString('pt-BR') : m.fala(b[m.k]!)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {G.size > 1 && <Tracado P={[...G].sort((p, q) => q[1] - p[1]).slice(0, 10).map(([k, v]) => ({ k, nome: k, v }))} forma="deitado" titulo="Foco por assunto" fala={foco.fala} colunas={['Assunto', 'Tempo']} />}
      {x.semDinheiro && <p className="mt-4 text-[15px] text-ink2">O dinheiro está escondido pelo PIN.</p>}
    </>
  )
}

function Atrasadas({ x }: { x: X }) {
  const { hoje } = x
  const [abre, poeAbre] = useState<Rascunho | null>(null)
  const L = x.tarefas.filter(t => t.estado === 'aberta' && t.vence && t.vence < hoje).sort(ordem)
  const seg = somaDias(hoje, ((8 - diaDaSemana(hoje)) % 7) || 7)
  const leva = (T: Tarefa[], vence: string | undefined, diz: string) =>
    fazer(gravar(T.map((t): Mudanca => ({ tabela: 'tarefas', id: t.id, campos: { vence, ...(!vence && { hora: undefined, repete: undefined }) } }))), diz)
  if (!L.length) return <p className="text-lg">Nenhuma tarefa atrasada.</p>
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink2">{quantos(L.length, 'tarefa passou', 'tarefas passaram')} do dia. Dê um destino a cada uma.</p>
        {L.length > 1 && <Botao onClick={() => leva(L, seg, `${quantos(L.length, 'tarefa foi', 'tarefas foram')} para segunda, ${dataCurta(seg)}.`)}>Todas para segunda</Botao>}
      </div>
      <Lista
        L={L}
        passo={15}
        item={t => (
          <li key={t.id} className="border-b border-linha py-3 last:border-0">
            <button type="button" onClick={() => poeAbre(t)} className="min-h-11 w-full text-left">
              <span className="block font-semibold wrap-anywhere">{t.titulo}</span>
              <span className="text-[14.5px] text-alerta">era para {diaRelativo(t.vence!, hoje)}</span>
            </button>
            <p className="mt-1.5 flex flex-wrap gap-1.5">
              <Botao className="px-3!" onClick={() => leva([t], hoje, 'Ficou para hoje.')}>
                Hoje
              </Botao>
              <Botao className="px-3!" onClick={() => leva([t], somaDias(hoje, 1), 'Ficou para amanhã.')}>
                Amanhã
              </Botao>
              {seg !== somaDias(hoje, 1) && (
                <Botao className="px-3!" onClick={() => leva([t], seg, `Ficou para segunda, ${dataCurta(seg)}.`)}>
                  Segunda
                </Botao>
              )}
              <Botao className="px-3!" onClick={() => leva([t], undefined, 'Ficou sem dia.')}>
                Sem dia
              </Botao>
              <Botao jeito="risco" className="px-3!" onClick={() => fazer(excluir('tarefas', t.id), 'Foi para a lixeira.')}>
                Descartar
              </Botao>
            </p>
          </li>
        )}
      />
      {abre && <Editar t={abre} hoje={hoje} aoFechar={() => poeAbre(null)} />}
    </>
  )
}

function Paradas({ x }: { x: X }) {
  const { hoje } = x
  const T = x.x
  const [anota, poeAnota] = useState<Meta | null>(null)
  const [tarefa, poeTarefa] = useState<Rascunho | null>(null)
  if (!T) return null
  const L = x.metas.filter(m => ['parada', 'passou', 'chegou'].includes(T.F.get(m.id)!))
  const outras = x.metas.filter(m => ['ativa', 'batida', 'estourou'].includes(T.F.get(m.id)!))
  if (!x.metas.length)
    return (
      <>
        <Nada>Você ainda não tem metas. Quando tiver, as que ficarem 14 dias sem andar aparecem aqui.</Nada>
        <Botao className="mt-4" onClick={() => ir('metas/nova')}>
          Criar uma meta
        </Botao>
      </>
    )
  return (
    <>
      {L.length ? (
        <ul className="mb-8">
          {L.map(m => {
            const f = T.F.get(m.id)!
            const a = T.A.get(m.id)!
            return (
              <li key={m.id} className="border-b border-linha py-2 last:border-0">
                <LinhaMeta m={m} a={a} f={f} hoje={hoje} parada={diasParada(a, m, hoje, T.criada.get(m.id))} />
                <p className="mb-2 flex flex-wrap gap-1.5">
                  {f !== 'parada' && (
                    <Botao className="px-3!" onClick={() => encerrar(m, 'feita', hoje)}>
                      Concluir
                    </Botao>
                  )}
                  {f !== 'chegou' && m.medida === 'mao' && (
                    <Botao className="px-3!" onClick={() => poeAnota(m)}>
                      Anotar
                    </Botao>
                  )}
                  {f === 'parada' && (
                    <Botao className="px-3!" onClick={() => poeTarefa({ meta: m.id })}>
                      <CalendarPlus size={18} aria-hidden /> Criar tarefa
                    </Botao>
                  )}
                  {f === 'passou' && (
                    <Botao className="px-3!" onClick={() => prorrogar(m, hoje)}>
                      Dar mais prazo
                    </Botao>
                  )}
                  <Botao className="px-3!" onClick={() => encerrar(m, 'guardada', hoje)}>
                    Arquivar
                  </Botao>
                </p>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mb-8 text-lg">Nenhuma meta parada nem vencida.</p>
      )}
      {outras.length > 0 && (
        <section>
          <h2 className="mb-1 text-xl font-bold">As que estão andando</h2>
          {outras.slice(0, 8).map(m => (
            <LinhaMeta key={m.id} m={m} a={T.A.get(m.id)!} f={T.F.get(m.id)!} hoje={hoje} />
          ))}
        </section>
      )}
      {anota && <Anotar m={anota} valor={T.A.get(anota.id)!.valor} registros={T.fonte.L('m-progresso').filter(l => (l.v.meta as string[] | undefined)?.[0] === anota.id)} hoje={hoje} aoFechar={() => poeAnota(null)} />}
      {tarefa && <Editar t={tarefa} hoje={hoje} aoFechar={() => poeTarefa(null)} />}
    </>
  )
}

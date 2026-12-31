import { ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Cabeca } from '../../app/Cabeca'
import { ir } from '../../app/rota'
import { dataCurta, diaRelativo, mesCurto, segunda, somaDias } from '../../dados/datas'
import { Tracado } from '../../ui/graficos'
import { Bloco, Botao, Escolha, Lista, Nada } from '../../ui/ui'
import { useModulo } from '../nucleo/ganchos'
import { numeroDe, textoDe } from '../nucleo/modulo'
import { Planilhas } from '../nucleo/pecas'
import { faixas, idSemana, MEDIDORES, semanaDaVez, somar, type Dados, type Faixa } from './contas'
import { nomeDaVez } from './nomes'
import { Rever } from './Rever'
import { fazer } from '../../app/avisos'
import { useSinc } from '../../sync/estado'
import { Online, Texto } from '../claude/Pedidos'
import { pedirSemana, usePedidos, visto } from '../claude/pedidos'
import { useDados } from './usar'

export function Semana({ arg }: { arg: string }) {
  const pronto = useModulo('semana')
  const x = useDados()
  if (!pronto || !x) return <Cabeca titulo="Semana" />
  const r = /^rever-(\d{4}-\d\d-\d\d)(?:\/([1-5]))?$/.exec(arg)
  // O endereço pode ter sido escrito à mão: a semana sempre começa na segunda
  if (r) return <Rever key={segunda(r[1]!)} seg={segunda(r[1]!)} passo={+(r[2] ?? 1)} x={x} />
  return <Inicio x={x} />
}

function Inicio({ x }: { x: Dados }) {
  const { hoje } = x
  const seg = semanaDaVez(hoje)
  const S = x.L('m-semanas').filter(l => l.v.data)
  const daVez = S.find(l => l.id === idSemana(seg))
  const feita = !!daVez?.v.feita
  const antigas = S.filter(l => l.v.feita).sort((a, b) => (textoDe(a.v.data) < textoDe(b.v.data) ? 1 : -1))
  return (
    <>
      <Cabeca titulo="Semana" />
      <section className="vidro mb-4 max-w-3xl p-5">
        <h2 className="text-2xl font-extrabold">{feita ? `Você já reviu ${nomeDaVez(seg, hoje)}` : `Rever ${nomeDaVez(seg, hoje)}`}</h2>
        <p className="mt-1 line-clamp-4 wrap-anywhere">{feita ? textoDe(daVez!.v.reflexao) || 'Dá para abrir de novo e completar.' : 'Vitórias, números, atrasadas, metas paradas e uma reflexão curta. Uns cinco minutos.'}</p>
        <p className="mt-4 flex flex-wrap gap-2">
          <Botao jeito="cheio" onClick={() => ir(`semana/rever-${seg}/1`)}>
            {feita ? 'Abrir de novo' : daVez ? 'Continuar' : 'Começar'}
          </Botao>
          {seg !== segunda(hoje) && (
            <Botao onClick={() => ir(`semana/rever-${segunda(hoje)}/1`)}>
              Rever esta semana
            </Botao>
          )}
        </p>
      </section>
      <Comentario x={x} seg={seg} />
      <Graficos x={x} />
      <div className="max-w-3xl">
        <Bloco titulo="Semanas revistas">
          {antigas.length ? (
            <Lista
              L={antigas}
              passo={12}
              item={l => (
                <li key={l.id} className="border-b border-linha last:border-0">
                  <a href={`#/semana/rever-${textoDe(l.v.data)}/5`} className="flex min-h-14 items-center gap-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">
                        {dataCurta(textoDe(l.v.data))} a {dataCurta(somaDias(textoDe(l.v.data), 6))}
                        <span className="font-normal text-ink2">{l.v.como ? `, ${{ boa: 'boa', normal: 'normal', dificil: 'difícil' }[textoDe(l.v.como)] ?? ''}` : ''}</span>
                      </span>
                      <span className="line-clamp-2 text-[15px] text-ink2 wrap-anywhere">{textoDe(l.v.reflexao) || textoDe(l.v.vitorias) || [numeroDe(l.v.tarefas) && `${l.v.tarefas} tarefas`, numeroDe(l.v.treinos) && `${l.v.treinos} treinos`].filter(Boolean).join(', ') || `Revista ${diaRelativo(textoDe(l.v.feita), hoje)}`}</span>
                    </span>
                    <ChevronRight size={20} aria-hidden className="flex-none text-ink2" />
                  </a>
                </li>
              )}
            />
          ) : (
            <Nada>As revisões guardadas ficam aqui, para você reler.</Nada>
          )}
        </Bloco>
        <Planilhas m="semana" />
      </div>
    </>
  )
}

/** O que o Claude achou da semana. Dinheiro, atendimentos e psicóloga não vão no pedido */
function Comentario({ x, seg }: { x: Dados; seg: string }) {
  const { ligada } = useSinc()
  const L = usePedidos()
  const p = L?.find(p => p.tipo === 'semana' && p.alvo === seg)
  if (!L || (!ligada && !p)) return null
  const pede = () => fazer(pedirSemana(x, seg), 'Pedido guardado.')
  return (
    <section className="vidro mb-4 max-w-3xl p-5">
      <h2 className="mb-2 text-xl font-bold">Comentário do Claude</h2>
      {p?.estado === 'pronto' || p?.estado === 'visto' ? (
        <>
          <Texto s={p.resposta ?? ''} />
          <p className="mt-3 flex flex-wrap gap-2">
            {p.estado === 'pronto' && <Botao onClick={() => fazer(visto(p))}>Já li</Botao>}
            {ligada && <Botao onClick={pede}>Pedir outro</Botao>}
          </p>
        </>
      ) : p?.estado === 'espera' ? (
        <>
          <p className="mb-3">Pedido feito. Ele responde quando o caderno online for aberto.</p>
          <Online />
        </>
      ) : (
        <>
          <p className="mb-3">{p?.resposta || 'Ele lê os números da semana, as metas, as tarefas atrasadas e a sua reflexão. Dinheiro, atendimentos e o que está em Psicóloga não vão.'}</p>
          <Botao onClick={pede}>Pedir um comentário</Botao>
        </>
      )}
    </section>
  )
}

function Graficos({ x }: { x: Dados }) {
  const [f, poeF] = useState<Faixa>('semanas')
  const P = useMemo(() => faixas(f, x.hoje).map(p => ({ ...p, s: somar(x, p.de, p.ate) })), [f, x])
  const G = MEDIDORES.filter(m => P.some(p => p.s[m.k]))
  return (
    <section className="mb-4">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Gráficos</h2>
        <Escolha rotulo="Período dos gráficos" valor={f} opcoes={[['semanas', '8\u00a0semanas'], ['semestre', '6\u00a0meses'], ['ano', '1\u00a0ano']]} muda={poeF} />
      </header>
      {G.length ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
          {G.map(m => (
            <Tracado
              key={m.k}
              P={P.map(p => ({ k: p.de, nome: p.mes ? `${mesCurto(p.de)} de ${p.de.slice(0, 4)}` : `${dataCurta(p.de)} a ${dataCurta(p.ate)}`, v: (p.s[m.k] ?? 0) / (m.por ?? 1) }))}
              forma="barras"
              titulo={`${m.nome} por ${f === 'ano' ? 'mês' : 'semana'}`}
              fala={v => m.fala(m.por ? Math.round(v * m.por) : v)}
              curto={m.curto}
              rotulo={p => (f === 'ano' ? mesCurto(p.k) : dataCurta(p.k))}
              colunas={[f === 'ano' ? 'Mês' : 'Semana', m.nome]}
              altura={210}
              className="vidro p-4"
            />
          ))}
        </div>
      ) : (
        <Nada>Os gráficos aparecem sozinhos quando houver tarefas feitas, treinos, foco, hábitos ou gastos.</Nada>
      )}
      {x.semDinheiro && G.length > 0 && <p className="mt-4 text-[15px] text-ink2">Os gráficos de dinheiro estão escondidos pelo PIN.</p>}
    </section>
  )
}

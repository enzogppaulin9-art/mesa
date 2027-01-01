import { ArrowDown, ArrowUp, CalendarCheck2, Eye, EyeOff, Maximize2, Plus, Settings2, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { ir } from '../../app/rota'
import type { Base, Visao } from '../../dados/esquema'
import { excluirPlanilhas } from '../../dados/lixeira'
import { useMotor } from '../../dados/useMotor'
import { useVisoes } from '../../dados/vivo'
import { mostrar } from '../../motor/base'
import { escolher } from '../../motor/filtro'
import { quantos } from '../../motor/texto'
import { Botao, Dialogo, Escolha, SoIcone } from '../../ui/ui'
import { Lancar } from '../dinheiro/Lancar'
import { abre, nomeDe } from '../paginas/arvore'
import { EditarColuna, EditarTotal } from '../planilhas/Colunas'
import { Ficha as FichaLinha } from '../planilhas/Ficha'
import { Grade } from '../planilhas/Grade'
import { abaInicial, medidas, repetidas, type DoQuadro, type Grupo } from './grupos'

/** Uma planilha aberta dentro do Painel: rola, edita e soma ali mesmo */
export function QuadroPlanilha({ g, B, q, tela, muda, some, sobe, desce }: { g: Grupo; B: Map<string, Base>; q?: DoQuadro; tela: 'celular' | 'larga'; muda: (q: DoQuadro) => void; some?: () => void; sobe?: () => void; desce?: () => void }) {
  const chave = 'painel-aba-' + g.id
  const [aba, poeAba] = useState(() => localStorage.getItem(chave) ?? '')
  const [opcoes, poeOpcoes] = useState(false)
  const [lanca, poeLanca] = useState(false)
  const hoje = useHoje()
  const id = g.abas.some(p => p.id === aba) ? aba : abaInicial(g, B)
  const m = medidas(q, tela)
  const nome = nomeDe(g.abas.find(p => p.id === id))
  const [hj, poeHj] = useState(0)
  const exclui = async (ids: string[], diz: string) => {
    poeOpcoes(false)
    await fazer(excluirPlanilhas(ids), diz)
  }
  // Longe da tela, o quadro só guarda o lugar: muitas planilhas não pesam ao abrir
  const caixa = useRef<HTMLElement>(null)
  const [perto, poePerto] = useState(false)
  useEffect(() => {
    if (perto) return
    const o = new IntersectionObserver(E => E.some(e => e.isIntersecting) && poePerto(true), { rootMargin: '400px' })
    o.observe(caixa.current!)
    return () => o.disconnect()
  }, [perto])
  return (
    <section ref={caixa} data-quadro={g.id} aria-label={g.nome} className="vidro mb-4 overflow-hidden md:mb-5">
      <header className="flex items-center gap-1 py-0.5 pr-1 pl-4">
        <h2 className="min-w-0 flex-1 truncate text-[15px] font-bold md:text-[17px]">{g.nome}</h2>
        {B.get(id)?.hoje && (
          <SoIcone rotulo={`Ir para hoje em ${g.nome}`} className="size-10! text-ink!" onClick={() => poeHj(n => n + 1)}>
            <CalendarCheck2 size={18} aria-hidden />
          </SoIcone>
        )}
        <SoIcone rotulo={`Opções do quadro ${g.nome}`} className="size-10! text-ink!" onClick={() => poeOpcoes(true)}>
          <Settings2 size={18} aria-hidden />
        </SoIcone>
        <SoIcone rotulo={`Abrir ${g.nome} em tela cheia`} className="size-10! text-ink!" onClick={() => ir(abre(id))}>
          <Maximize2 size={18} aria-hidden />
        </SoIcone>
      </header>
      <div className="border-t border-linha bg-papel">{perto ? <Embutida key={id} id={id} m={m} ir={hj} /> : <div style={{ height: m.alt }} />}</div>
      {g.abas.length > 1 && (
        <div role="tablist" aria-label={`Planilhas de ${g.nome}`} className="flex gap-1 overflow-x-auto border-t border-linha p-1.5 [scrollbar-width:none]">
          {g.abas.map(p => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={p.id === id}
              onClick={() => {
                localStorage.setItem(chave, p.id)
                poeAba(p.id)
              }}
              className={`min-h-9 flex-none rounded-full px-3 text-[13.5px] md:text-[14.5px] ${p.id === id ? 'bg-acento font-bold text-sobre' : 'text-ink2 hover:bg-suave hover:text-ink'}`}
            >
              {nomeDe(p)}
            </button>
          ))}
        </div>
      )}
      {g.m === 'dinheiro' && (
        <button type="button" onClick={() => poeLanca(true)} className="flex min-h-11 w-full items-center justify-center gap-2 border-t border-linha px-4 font-semibold text-tinta hover:bg-suave">
          <Plus size={18} aria-hidden /> Anotar gasto ou recebimento
        </button>
      )}
      {lanca && <Lancar em={id} dia={hoje} aoFechar={() => poeLanca(false)} />}
      {opcoes && (
        <Dialogo titulo={g.nome} aoFechar={() => poeOpcoes(false)}>
          <div className="grid gap-4">
            <div>
              <h3 className="mb-1.5 font-sans text-[15px] font-semibold">Altura do quadro</h3>
              <Escolha rotulo="Altura do quadro" valor={q?.alt ?? 'medio'} opcoes={[['baixo', 'Baixo'], ['medio', 'Médio'], ['alto', 'Alto']]} muda={alt => muda({ ...q, alt })} />
            </div>
            <div>
              <h3 className="mb-1.5 font-sans text-[15px] font-semibold">Tamanho da letra</h3>
              <Escolha rotulo="Tamanho da letra" valor={q?.letra ?? 'normal'} opcoes={[['menor', 'Menor'], ['normal', 'Normal'], ['maior', 'Maior']]} muda={letra => muda({ ...q, letra })} />
            </div>
            {g.m !== 'dinheiro' && (
              <Botao className="justify-self-start" onClick={() => (poeOpcoes(false), poeLanca(true))}>
                <Plus size={18} aria-hidden /> Anotar gasto ou recebimento aqui
              </Botao>
            )}
            <p className="flex flex-wrap gap-2">
              <Botao disabled={!sobe} onClick={sobe}>
                <ArrowUp size={18} aria-hidden /> Subir
              </Botao>
              <Botao disabled={!desce} onClick={desce}>
                <ArrowDown size={18} aria-hidden /> Descer
              </Botao>
              {some ? (
                <Botao onClick={() => (poeOpcoes(false), some())}>
                  <EyeOff size={18} aria-hidden /> Tirar do Painel
                </Botao>
              ) : (
                <Botao aria-pressed={q?.fora === false} onClick={() => muda({ ...q, fora: q?.fora === false ? undefined : false })}>
                  {q?.fora === false ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />} {q?.fora === false ? 'Tirar do Painel' : 'Mostrar também no Painel'}
                </Botao>
              )}
            </p>
            <div className="border-t border-linha pt-3">
              <p className="-ml-4 flex flex-wrap">
                <Botao jeito="risco" className="text-left wrap-anywhere" onClick={() => exclui([id], `${nome} foi para a Lixeira.`)}>
                  <Trash2 size={18} aria-hidden className="flex-none" /> {g.abas.length > 1 ? `Excluir só ${nome}` : 'Excluir planilha'}
                </Botao>
                {g.abas.length > 1 && (
                  <Botao jeito="risco" className="text-left" onClick={() => exclui(g.abas.map(p => p.id), `${g.nome} foi para a Lixeira.`)}>
                    <Trash2 size={18} aria-hidden className="flex-none" /> Excluir {g.abas.length === 2 ? 'as duas' : `as ${g.abas.length}`} planilhas
                  </Botao>
                )}
              </p>
              <p className="text-[15px] text-ink2">Fica 30 dias na Lixeira, e de lá dá para trazer de volta.</p>
            </div>
          </div>
        </Dialogo>
      )}
    </section>
  )
}

type Aberto = { t: 'coluna'; id: string | null } | { t: 'total' | 'linha'; id: string } | null
function Embutida({ id, m, ir }: { id: string; m: { alt: number; zoom: number }; ir: number }) {
  // Só os toques dados com esta aba aberta contam
  const [antes] = useState(ir)
  const a = useMotor(id)
  const V = useVisoes(id)
  const [aberto, abreIsto] = useState<Aberto>(null)
  // A primeira tabela, com os filtros e a ordem que ela já tem
  const visao = useMemo<Visao | null>(() => V && (V.find(v => v.jeito === 'tabela') ?? { id: '', criado: 0, mod: 0, base: id, nome: 'Tabela', jeito: 'tabela', ordem: 0 }), [V, id])
  const L = useMemo(() => (a && visao ? escolher(a.motor, id, visao, '') : []), [a, visao, id])
  const colunas = useMemo(() => {
    const fora = new Set(visao?.ocultas)
    const C = a?.p.base.colunas ?? []
    let vis = C.filter(c => !fora.has(c.id))
    const por = visao?.por && C.find(c => c.id === visao.por)
    if (a && por) {
      // O título de cada grupo já traz o dia: sobra lugar para o que muda de linha em linha
      const de = new Map(C.map(c => [c.id, c]))
      const R = repetidas(L, por.id, vis.filter(c => c !== por && c.id !== a.p.base.hoje?.estado).map(c => c.id), (i, c) => mostrar(a.motor.valor(id, i, c), de.get(c)!))
      vis = vis.filter(c => c !== por && !R.has(c.id))
    }
    return vis.length ? vis : C.slice(0, 1)
  }, [a, visao, L, id])
  if (!a || !visao) return <div style={{ height: m.alt }} />
  return (
    <>
      <Grade a={a} visao={visao} L={L} colunas={colunas} filtrada={L.length < a.p.linhas.length} abrirLinha={id => abreIsto({ t: 'linha', id })} abrirColuna={id => abreIsto({ t: 'coluna', id })} abrirTotal={id => abreIsto({ t: 'total', id })} mini={{ ...m, dia: a.p.base.hoje?.data, ir: ir - antes }} />
      {!L.length && !a.vindo && <p className="px-3 py-2 text-[14px] text-ink2">{a.p.linhas.length ? `Nenhuma das ${quantos(a.p.linhas.length, 'linha', 'linhas')} passa no filtro.` : 'Ainda sem linhas.'}</p>}
      {aberto?.t === 'coluna' && <EditarColuna key={aberto.id ?? ''} a={a} id={aberto.id} visao={visao} aoFechar={() => abreIsto(null)} />}
      {aberto?.t === 'total' && a.p.base.colunas.some(c => c.id === aberto.id) && <EditarTotal a={a} id={aberto.id} aoFechar={() => abreIsto(null)} />}
      {aberto?.t === 'linha' && <FichaLinha a={a} id={aberto.id} aoFechar={() => abreIsto(null)} />}
    </>
  )
}

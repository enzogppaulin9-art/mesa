import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { bd } from '../../dados/banco'
import { dataFalada, diaRelativo, maiuscula, dataDe, somaMeses } from '../../dados/datas'
import { reais } from '../../dados/dinheiro'
import type { Linha } from '../../dados/esquema'
import { gravar } from '../../dados/gravar'
import { quantos } from '../../motor/texto'
import { Tracado } from '../../ui/graficos'
import { Botao, Destaque, Nada, Ponto } from '../../ui/ui'
import { useLinhas, useModulo, useOpcoes } from '../nucleo/ganchos'
import { numeroDe, textoDe } from '../nucleo/modulo'
import { DoModulo, DuasPartes } from '../nucleo/DoModulo'
import { Numeros, Passador } from '../nucleo/pecas'
import { daEntrada, doMes } from './contas'
import { Lancar } from './Lancar'

const SEM = 'Sem categoria'
/** Os reais grandes e os centavos pequenos; valor comprido encolhe para caber */
function Valor({ c }: { c: number }) {
  const [I = '', resto] = reais(c).split(',')
  return (
    <span style={{ fontSize: I.length > 7 ? `${7 / I.length}em` : undefined }}>
      {I}
      <span className="text-[.42em]">,{resto}</span>
    </span>
  )
}
/** "Dezembro", com o ano só quando não é o de hoje */
export const nomeMes = (mes: string, hoje?: string) => maiuscula(new Intl.DateTimeFormat('pt-BR', { month: 'long', ...(hoje?.startsWith(mes.slice(0, 4)) ? {} : { year: 'numeric' }) }).format(dataDe(mes + '-01')))

export const Dinheiro = ({ arg }: { arg: string }) => (arg === 'planilhas' ? <DoModulo m="dinheiro" /> : <Lancamentos arg={arg} />)
function Lancamentos({ arg }: { arg: string }) {
  const hoje = useHoje()
  const pronto = useModulo('dinheiro')
  const T = useLinhas('m-dinheiro')
  const categorias = useOpcoes('m-dinheiro', 'categoria')
  const formas = useOpcoes('m-dinheiro', 'forma')
  const [mes, poeMes] = useState(hoje.slice(0, 7))
  const [so, poeSo] = useState<string | undefined>()
  const [aberta, abre] = useState<Linha | 'nova' | null>(null)
  const velhas = useLiveQuery(async () => (await bd.entrada.toArray()).filter(e => e.tipo === 'despesa' && !e.lixo), [])
  const m = useMemo(() => T && doMes(T, mes, so), [T, mes, so])
  if (!pronto || !T || !m) return <Cabeca titulo="Dinheiro" />
  const pedida = arg && T.find(l => l.id === arg)
  const nome = (id: string) => categorias.find(c => c.id === id)?.nome ?? SEM
  const dias = [...new Set(m.L.map(l => l.v.data as string))]
  return (
    <>
      <Cabeca titulo="Dinheiro" />
      <DuasPartes m="dinheiro" em="tela" />
      <div className="max-w-3xl">
        {!!velhas?.length && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl bg-marca px-4 py-3">
            <span>{quantos(velhas.length, 'gasto está', 'gastos estão')} na Entrada, de antes desta tela existir.</span>
            <Botao jeito="pes" onClick={() => fazer(gravar(daEntrada(velhas, T)), `${quantos(velhas.length, 'gasto veio', 'gastos vieram')} para cá.`)}>
              Trazer para cá
            </Botao>
          </div>
        )}
        <Passador titulo={nomeMes(mes, hoje)} antes="Mês anterior" depois="Próximo mês" vai={d => (poeMes(x => somaMeses(x + '-01', d).slice(0, 7)), poeSo(undefined))}>
          <Botao jeito="cheio" className="ml-auto" onClick={() => abre('nova')}>
            <Plus size={18} aria-hidden /> Lançar
          </Botao>
        </Passador>
        {(m.entrou > 0 || m.saiu > 0) && (
          <>
            <Destaque className="pt-3" n={<Valor c={Math.abs(m.entrou - m.saiu)} />} diz={m.entrou >= m.saiu ? 'Sobrou no mês' : m.entrou ? 'Faltou no mês' : 'Saiu no mês'} parte={m.entrou ? m.saiu / m.entrou : undefined} sobre="Quanto do que entrou já saiu" />
            <Numeros
              L={[
                ['Entrou', reais(m.entrou)],
                ['Saiu', reais(m.saiu)],
              ]}
            />
          </>
        )}
        {m.categorias.length > 1 && so === undefined && (
          <div className="vidro mb-4 p-4">
            <Tracado P={m.categorias.map(c => ({ k: c.id, nome: nome(c.id), v: c.v }))} forma="deitado" titulo="Para onde foi" fala={reais} colunas={['Categoria', 'Saiu']} aoTocar={p => poeSo(p.k)} />
          </div>
        )}
        {so !== undefined && (
          <Botao className="mb-4" onClick={() => poeSo(undefined)}>
            Só {nome(so)}, {reais(m.categorias.find(c => c.id === so)?.v ?? 0)} <X size={18} aria-label="Mostrar tudo" />
          </Botao>
        )}
        {dias.map(d => (
          <section key={d} className="vidro mb-3 px-4 pt-2.5">
            <h3 className="font-sans text-[15px] font-semibold text-ink2">{Math.abs(+dataDe(d) - +dataDe(hoje)) < 2 * 864e5 ? maiuscula(diaRelativo(d, hoje)) : dataFalada(d)}</h3>
            <ul>
              {m.L.filter(l => l.v.data === d).map(l => {
                const v = numeroDe(l.v.valor) ?? 0
                const c = categorias.find(c => c.id === l.v.categoria)
                return (
                  <li key={l.id} className="border-b border-linha last:border-0">
                    <button type="button" onClick={() => abre(l)} className="flex min-h-13 w-full items-center gap-3 py-2 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-anywhere">{textoDe(l.v.descricao) || 'Sem descrição'}</span>
                        <span className="flex flex-wrap items-center gap-x-2 text-[14.5px] text-ink2">
                          {c && <Ponto cor={c.cor} />}
                          {[c?.nome ?? SEM, formas.find(f => f.id === l.v.forma)?.nome].filter(Boolean).join(', ')}
                        </span>
                      </span>
                      <span className="flex-none text-right font-semibold tabular-nums">{v > 0 ? `+ ${reais(v)}` : reais(-v)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {!m.L.length && <Nada>{T.length ? 'Nada neste mês.' : 'Lance o primeiro gasto aqui ou capture “almoço 32,50 pix” de qualquer tela. A categoria é sugerida pelo que você já usou.'}</Nada>}
      </div>
      {(aberta || pedida) && <Lancar key={aberta === 'nova' ? 'nova' : (aberta || (pedida as Linha)).id} l={aberta === 'nova' ? undefined : aberta || (pedida as Linha)} T={T} dia={mes === hoje.slice(0, 7) ? hoje : mes + '-01'} aoFechar={() => (abre(null), arg && location.replace('#/dinheiro'))} />}
    </>
  )
}

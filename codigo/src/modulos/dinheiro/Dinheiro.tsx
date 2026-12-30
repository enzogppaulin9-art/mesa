import { useLiveQuery } from 'dexie-react-hooks'
import { Plus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { bd } from '../../dados/banco'
import { dataFalada, diaRelativo, maiuscula, dataDe, somaMeses } from '../../dados/datas'
import { centavosDe, reais } from '../../dados/dinheiro'
import type { Linha } from '../../dados/esquema'
import { excluir, gravar } from '../../dados/gravar'
import { quantos } from '../../motor/texto'
import { Tracado } from '../../ui/graficos'
import { Botao, Dialogo, Escolha, Nada, Ponto, Rotulo } from '../../ui/ui'
import { useLinhas, useModulo, useOpcoes } from '../nucleo/ganchos'
import { celulas, garantir, novaLinhaDe, numeroDe, textoDe } from '../nucleo/modulo'
import { Fichas, Numeros, Passador, Planilhas } from '../nucleo/pecas'
import { categoriaDe, daEntrada, doMes } from './contas'

const SEM = 'Sem categoria'
/** "Dezembro", com o ano só quando não é o de hoje */
export const nomeMes = (mes: string, hoje?: string) => maiuscula(new Intl.DateTimeFormat('pt-BR', { month: 'long', ...(hoje?.startsWith(mes.slice(0, 4)) ? {} : { year: 'numeric' }) }).format(dataDe(mes + '-01')))

export function Dinheiro({ arg }: { arg: string }) {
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
          <Numeros
            L={[
              ['Entrou', reais(m.entrou)],
              ['Saiu', reais(m.saiu)],
              [m.entrou >= m.saiu ? 'Sobrou' : 'Faltou', reais(Math.abs(m.entrou - m.saiu))],
            ]}
          />
        )}
        {m.categorias.length > 1 && so === undefined && (
          <div className="mb-8">
            <Tracado P={m.categorias.map(c => ({ k: c.id, nome: nome(c.id), v: c.v }))} forma="deitado" titulo="Para onde foi" fala={reais} colunas={['Categoria', 'Saiu']} aoTocar={p => poeSo(p.k)} />
          </div>
        )}
        {so !== undefined && (
          <Botao className="mb-4" onClick={() => poeSo(undefined)}>
            Só {nome(so)}, {reais(m.categorias.find(c => c.id === so)?.v ?? 0)} <X size={18} aria-label="Mostrar tudo" />
          </Botao>
        )}
        {dias.map(d => (
          <section key={d} className="mb-5">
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
        <Planilhas m="dinheiro" />
      </div>
      {(aberta || pedida) && <Lancar key={aberta === 'nova' ? 'nova' : (aberta || (pedida as Linha)).id} l={aberta === 'nova' ? undefined : aberta || (pedida as Linha)} T={T} dia={mes === hoje.slice(0, 7) ? hoje : mes + '-01'} aoFechar={() => (abre(null), arg && location.replace('#/dinheiro'))} />}
    </>
  )
}

export function Lancar({ l, T, dia, aoFechar }: { l?: Linha; T: Linha[]; dia: string; aoFechar: () => void }) {
  const categorias = useOpcoes('m-dinheiro', 'categoria')
  const formas = useOpcoes('m-dinheiro', 'forma')
  const v0 = numeroDe(l?.v.valor)
  const [valor, poeValor] = useState(v0 === undefined ? '' : (Math.abs(v0) / 100).toFixed(2).replace('.', ','))
  const [entra, poeEntra] = useState((v0 ?? 0) > 0)
  const [descricao, poeDescricao] = useState(textoDe(l?.v.descricao))
  const [data, poeData] = useState(textoDe(l?.v.data) || dia)
  const [mao, poeMao] = useState<string | undefined | null>(l ? textoDe(l.v.categoria) || undefined : null)
  const [forma, poeForma] = useState(textoDe(l?.v.forma) || undefined)
  const [faltou, poeFaltou] = useState(false)
  const c = centavosDe(valor)
  // Até a pessoa escolher, a categoria acompanha a descrição
  const categoria = mao === null ? categoriaDe(descricao, T, id => categorias.some(o => o.id === id)) : mao
  return (
    <Dialogo titulo={l ? 'Lançamento' : 'Lançar'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (!c) return poeFaltou(true)
          const v = { data: data || dia, descricao: descricao.trim() || undefined, valor: entra ? c : -c, categoria, forma }
          await garantir('dinheiro')
          if (await fazer(gravar([l ? celulas(l.id, v) : novaLinhaDe('m-dinheiro', v)]), l ? undefined : `${reais(c)} ${entra ? 'recebidos' : 'gastos'}, guardado.`)) aoFechar()
        }}
      >
        <Escolha rotulo="Entrou ou saiu" valor={entra ? 'entrou' : 'saiu'} opcoes={[['saiu', 'Gastei'], ['entrou', 'Recebi']]} muda={x => poeEntra(x === 'entrou')} />
        <div className="grid grid-cols-2 gap-3">
          <Rotulo t="Valor (R$)">
            <input data-foco={l ? undefined : ''} className="campo text-xl! font-semibold tabular-nums" inputMode="decimal" placeholder="0,00" aria-invalid={faltou && !c} value={valor} onChange={e => (poeValor(e.target.value), poeFaltou(false))} />
          </Rotulo>
          <Rotulo t="Dia">
            <input type="date" className="campo" value={data} onChange={e => poeData(e.target.value)} />
          </Rotulo>
        </div>
        {faltou && !c && <p role="alert" className="-mt-2 text-alerta">Escreva o valor, como 32,50.</p>}
        <Rotulo t="Descrição">
          <input className="campo" maxLength={300} value={descricao} onChange={e => poeDescricao(e.target.value)} />
        </Rotulo>
        <Fichas rotulo="Categoria" valor={categoria} opcoes={categorias} muda={poeMao} />
        <Fichas rotulo="Forma" valor={forma} opcoes={formas} muda={poeForma} />
        <footer className="flex items-center justify-between gap-3">
          {l ? (
            <Botao jeito="risco" onClick={() => (aoFechar(), fazer(excluir('linhas', l.id), 'Foi para a lixeira.'))}>
              Excluir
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

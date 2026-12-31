import { MessageCircle, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { dataFalada, diaRelativo, horaFalada, maiuscula, type Dia } from '../../dados/datas'
import { centavosDe, reais } from '../../dados/dinheiro'
import type { Linha } from '../../dados/esquema'
import { excluir, gravar } from '../../dados/gravar'
import { plano, quantos } from '../../motor/texto'
import { Botao, Dialogo, Escolha, Lista, Nada, Rotulo, Seta } from '../../ui/ui'
import { useLinhas, useModulo, useOpcoes } from '../nucleo/ganchos'
import { celulas, novaLinhaDe, numeroDe, textoDe } from '../nucleo/modulo'
import { Fichas, Numeros, Planilhas } from '../nucleo/pecas'
import { apagar, bate, dadosDe, listaDe, salvar, zap, type Dados } from './agenda'

type Aba = 'agenda' | 'clientes' | 'servicos'
const reaisCampo = (c: number | undefined) => (c === undefined ? '' : (c / 100).toFixed(2).replace('.', ','))
const nomeDe = (l: Linha | undefined) => textoDe(l?.v.nome)

export function Atendimentos({ arg }: { arg: string }) {
  const hoje = useHoje()
  const pronto = useModulo('atendimentos')
  const A = useLinhas('m-atendimentos')
  const C = useLinhas('m-clientes')
  const S = useLinhas('m-servicos')
  const [aba, poeAba] = useState<Aba>('agenda')
  const procurado = arg ? C?.find(c => c.id === arg) : undefined
  const [aberto, abre] = useState<Linha | 'novo' | null>(null)
  const [recebe, poeRecebe] = useState<Linha | null>(null)
  const x = useMemo(() => {
    const L = (A ?? []).filter(l => textoDe(l.v.data))
    const k = (l: Linha) => textoDe(l.v.data) + (textoDe(l.v.hora) || '99')
    const cresce = (a: Linha, b: Linha) => (k(a) < k(b) ? -1 : 1)
    const marcado = (l: Linha) => (textoDe(l.v.estado) || 'marcado') === 'marcado'
    return {
      esquecidos: L.filter(l => marcado(l) && (l.v.data as string) < hoje).sort(cresce),
      proximos: L.filter(l => (l.v.data as string) >= hoje).sort(cresce),
      passados: L.filter(l => !marcado(l) && (l.v.data as string) < hoje).sort((a, b) => cresce(b, a)),
      mes: L.filter(l => l.v.estado === 'feito' && textoDe(l.v.data).startsWith(hoje.slice(0, 7))),
    }
  }, [A, hoje])
  if (!pronto || !A || !C || !S) return <Cabeca titulo="Atendimentos" />
  const linha = (l: Linha) => <Horario key={l.id} l={l} C={C} S={S} hoje={hoje} abre={() => abre(l)} recebe={() => poeRecebe(l)} />
  const dias = [...new Set(x.proximos.map(l => l.v.data as string))]
  const pedido = arg ? A.find(l => l.id === arg) : undefined
  const vendo = aberto ?? pedido ?? null
  return (
    <>
      <Cabeca titulo="Atendimentos" />
      <div className="max-w-3xl">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Escolha<Aba> rotulo="Mostrar" className="min-w-0 flex-[1_1_300px]" valor={aba} muda={poeAba} opcoes={[['agenda', 'Agenda'], ['clientes', 'Clientes'], ['servicos', 'Serviços']]} />
          {aba === 'agenda' && (
            <Botao jeito="cheio" onClick={() => abre('novo')}>
              <Plus size={18} aria-hidden /> Horário
            </Botao>
          )}
        </div>
        {aba === 'agenda' && (
          <>
            {x.mes.length > 0 && (
              <Numeros
                L={[
                  ['Recebido no mês', reais(x.mes.reduce((s, l) => s + (numeroDe(l.v.valor) ?? 0), 0))],
                  ['Feitos no mês', String(x.mes.length)],
                ]}
              />
            )}
            {x.esquecidos.length > 0 && (
              <section className="vidro mb-4 px-4 py-3">
                <h2 className="text-xl font-bold">Faltou dizer como foi</h2>
                <ul>{x.esquecidos.map(linha)}</ul>
              </section>
            )}
            {dias.map(d => (
              <section key={d} className="vidro mb-4 px-4 py-3">
                <h2 className="text-xl font-bold">{['hoje', 'amanhã'].includes(diaRelativo(d, hoje)) ? maiuscula(diaRelativo(d, hoje)) : dataFalada(d)}</h2>
                <ul>{x.proximos.filter(l => l.v.data === d).map(linha)}</ul>
              </section>
            ))}
            {!dias.length && <Nada>{A.length ? 'Nenhum horário marcado de hoje em diante.' : 'Marque o primeiro horário. O nome do cliente digitado ali já vira uma ficha.'}</Nada>}
            {x.passados.length > 0 && (
              <details className="mt-6">
                <summary className="flex min-h-11 items-center font-semibold">Anteriores ({x.passados.length})<Seta /></summary>
                <Lista L={x.passados} passo={20} item={linha} />
              </details>
            )}
          </>
        )}
        {aba === 'clientes' && <Clientes C={C} A={A} S={S} hoje={hoje} />}
        {procurado && <EditarCliente key={arg} c={procurado} A={A.filter(a => listaDe(a.v.cliente)[0] === arg)} S={S} hoje={hoje} aoFechar={() => (poeAba('clientes'), location.replace('#/atendimentos'))} />}
        {aba === 'servicos' && <Servicos S={S} />}
        <Planilhas m="atendimentos" />
      </div>
      {vendo && <Editar key={vendo === 'novo' ? 'novo' : vendo.id} l={vendo === 'novo' ? undefined : vendo} A={A} C={C} S={S} aoFechar={() => (abre(null), arg && location.replace('#/atendimentos'))} />}
      {recebe && <Receber l={recebe} C={C} S={S} aoFechar={() => poeRecebe(null)} />}
    </>
  )
}

function Horario({ l, C, S, hoje, abre, recebe }: { l: Linha; C: Linha[]; S: Linha[]; hoje: Dia; abre: () => void; recebe: () => void }) {
  const d = dadosDe(l, C)
  const v = d.valor
  const diz = { feito: 'recebido', faltou: 'faltou', cancelado: 'cancelado' }[d.estado]
  return (
    <li className="flex items-center gap-3 border-b border-linha py-1.5 last:border-0">
      <button type="button" onClick={abre} className={`flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left ${['faltou', 'cancelado'].includes(d.estado) ? 'text-ink2 line-through' : ''}`}>
        <span className="w-14 flex-none font-semibold tabular-nums">{d.hora ? horaFalada(d.hora) : 'O dia'}</span>
        <span className="min-w-0">
          <span className="block font-semibold wrap-anywhere">{d.cliente || 'Sem cliente'}</span>
          <span className="block text-[14.5px] text-ink2 wrap-anywhere">
            {[d.data < hoje && diaRelativo(d.data, hoje), ...d.servicos.map(s => nomeDe(S.find(x => x.id === s))), v !== undefined && reais(v).replace(' ', '\u00a0'), diz].filter(Boolean).join(', ')}
          </span>
        </span>
      </button>
      {d.estado === 'marcado' && d.data <= hoje && <Botao onClick={recebe}>Recebi</Botao>}
    </li>
  )
}

function Receber({ l, C, S, aoFechar }: { l: Linha; C: Linha[]; S: Linha[]; aoFechar: () => void }) {
  const formas = useOpcoes('m-atendimentos', 'forma')
  const d = dadosDe(l, C)
  const [valor, poe] = useState(reaisCampo(d.valor))
  const c = centavosDe(valor)
  const vai = async (forma: string) => {
    if (!c) return
    if (await fazer(salvar(l, { ...d, valor: c, estado: 'feito', forma }, C, S), `${reais(c)} recebidos, já em Dinheiro.`)) aoFechar()
  }
  return (
    <Dialogo titulo={`Receber de ${d.cliente || 'atendimento'}`} aoFechar={aoFechar}>
      <Rotulo t="Valor (R$)">
        <input data-foco={d.valor ? undefined : ''} className="campo text-2xl! font-semibold tabular-nums" inputMode="decimal" placeholder="0,00" value={valor} onChange={e => poe(e.target.value)} />
      </Rotulo>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {formas.map(f => (
          <Botao key={f.id} jeito="cheio" className="min-h-14! px-2!" disabled={!c} onClick={() => vai(f.id)}>
            {f.nome}
          </Botao>
        ))}
      </div>
      <p className="mt-3 text-ink2">Toque em como foi pago. O valor entra sozinho em Dinheiro.</p>
    </Dialogo>
  )
}

function Editar({ l, A, C, S, aoFechar }: { l?: Linha; A: Linha[]; C: Linha[]; S: Linha[]; aoFechar: () => void }) {
  const hoje = useHoje()
  const estados = useOpcoes('m-atendimentos', 'estado')
  const formas = useOpcoes('m-atendimentos', 'forma')
  const [d, poe] = useState<Dados>(() => (l ? dadosDe(l, C) : { data: hoje, cliente: '', servicos: [], estado: 'marcado' }))
  const [valor, poeValor] = useState<string | null>(l && d.valor !== undefined ? reaisCampo(d.valor) : null)
  const [min, poeMin] = useState<string | null>(l && d.min !== undefined ? String(d.min) : null)
  const [vendo, poeVendo] = useState(false)
  const muda = (m: Partial<Dados>) => poe(o => ({ ...o, ...m }))
  // Até ele escrever, o valor e a duração são a soma dos serviços
  const soma = (k: string) => d.servicos.reduce((s, id) => s + (numeroDe(S.find(x => x.id === id)?.v[k]) ?? 0), 0)
  const V = valor === null ? soma('preco') || undefined : (centavosDe(valor) ?? undefined)
  const M = min === null ? soma('min') || undefined : Number(min) || undefined
  const junto = bate(A, { ...d, min: M }, l?.id)
  const novo = d.cliente.trim() && !C.some(c => plano(nomeDe(c)).trim() === plano(d.cliente).trim())
  return (
    <Dialogo titulo={l ? 'Atendimento' : 'Novo horário'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (vendo || !d.data) return
          poeVendo(true)
          if (await fazer(salvar(l, { ...d, valor: V, min: M }, C, S), l ? undefined : `Marcado para ${diaRelativo(d.data, hoje)}${d.hora ? `, às ${horaFalada(d.hora)}` : ''}.`)) aoFechar()
          poeVendo(false)
        }}
      >
        <div>
          <Rotulo t="Cliente">
            <input data-foco={l ? undefined : ''} className="campo" list="clientes" autoComplete="off" maxLength={200} value={d.cliente} onChange={e => muda({ cliente: e.target.value })} />
            <datalist id="clientes">
              {C.map(c => (
                <option key={c.id} value={nomeDe(c)} />
              ))}
            </datalist>
          </Rotulo>
          {novo && <p className="mt-1 text-ink2">Cliente novo: a ficha é criada junto.</p>}
        </div>
        <fieldset>
          <legend className="mb-1 text-[15px] font-semibold">Serviços</legend>
          <div className="flex flex-wrap gap-1.5">
            {S.map(s => {
              const sim = d.servicos.includes(s.id)
              return (
                <button key={s.id} type="button" aria-pressed={sim} onClick={() => muda({ servicos: sim ? d.servicos.filter(x => x !== s.id) : [...d.servicos, s.id] })} className={`min-h-11 rounded-xl px-3.5 text-left font-semibold wrap-anywhere ${sim ? 'bg-acento text-sobre' : 'bg-suave hover:bg-forte'}`}>
                  {nomeDe(s) || 'Sem nome'}
                </button>
              )
            })}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <Rotulo t="Dia">
            <input type="date" className="campo" required value={d.data} onChange={e => muda({ data: e.target.value })} />
          </Rotulo>
          <Rotulo t="Hora">
            <input type="time" className="campo" value={d.hora ?? ''} onChange={e => muda({ hora: e.target.value || undefined })} />
          </Rotulo>
          <Rotulo t="Valor (R$)">
            <input className="campo" inputMode="decimal" placeholder="0,00" value={valor ?? reaisCampo(V)} onChange={e => poeValor(e.target.value)} />
          </Rotulo>
          <Rotulo t="Duração (min)">
            <input className="campo" inputMode="numeric" value={min ?? String(M ?? '')} onChange={e => poeMin(e.target.value.replace(/\D/g, ''))} />
          </Rotulo>
        </div>
        {junto && (
          <p role="alert" className="rounded-xl bg-marca px-4 py-2.5">
            Bate com {dadosDe(junto, C).cliente || 'outro horário'}, às {horaFalada(textoDe(junto.v.hora))}.
          </p>
        )}
        {l && <Fichas obriga rotulo="Situação" valor={d.estado} opcoes={estados} muda={x => muda({ estado: x! })} />}
        {d.estado === 'feito' && <Fichas rotulo="Forma" valor={d.forma} opcoes={formas} muda={x => muda({ forma: x })} />}
        <Rotulo t="Observações">
          <textarea className="campo" rows={2} maxLength={5000} value={d.notas ?? ''} onChange={e => muda({ notas: e.target.value })} />
        </Rotulo>
        <footer className="flex items-center justify-between gap-3">
          {l ? (
            <Botao jeito="risco" onClick={() => (aoFechar(), fazer(apagar(l), 'Foi para a lixeira.'))}>
              Excluir
            </Botao>
          ) : (
            <span />
          )}
          <Botao type="submit" jeito="cheio" disabled={vendo}>
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

function Clientes({ C, A, S, hoje }: { C: Linha[]; A: Linha[]; S: Linha[]; hoje: Dia }) {
  const [q, poeQ] = useState('')
  const [aberto, abre] = useState<Linha | 'novo' | null>(null)
  const L = C.filter(c => plano(`${nomeDe(c)} ${textoDe(c.v.fone)}`).includes(plano(q).trim())).sort((a, b) => nomeDe(a).localeCompare(nomeDe(b), 'pt-BR'))
  const de = (c: Linha) => A.filter(a => listaDe(a.v.cliente)[0] === c.id)
  return (
    <>
      <div className="mb-3 flex gap-2">
        <input type="search" aria-label="Procurar cliente" placeholder="Nome ou telefone" className="campo min-w-0 flex-1" value={q} onChange={e => poeQ(e.target.value)} />
        <Botao jeito="cheio" onClick={() => abre('novo')}>
          <Plus size={18} aria-hidden /> Cliente
        </Botao>
      </div>
      <Lista
        L={L}
        item={c => {
          const f = de(c).filter(a => a.v.estado === 'feito')
          return (
            <li key={c.id} className="border-b border-linha last:border-0">
              <button type="button" onClick={() => abre(c)} className="min-h-14 w-full py-2 text-left">
                <span className="block font-semibold wrap-anywhere">{nomeDe(c) || 'Sem nome'}</span>
                <span className="block text-[14.5px] text-ink2 wrap-anywhere">{[textoDe(c.v.fone), f.length ? quantos(f.length, 'atendimento', 'atendimentos') : 'nenhum atendimento feito'].filter(Boolean).join(', ')}</span>
              </button>
            </li>
          )
        }}
      />
      {!L.length && <Nada>{C.length ? 'Ninguém com este nome.' : 'Os clientes aparecem aqui quando você marca um horário, ou pelo botão acima.'}</Nada>}
      {aberto && <EditarCliente key={aberto === 'novo' ? 'novo' : aberto.id} c={aberto === 'novo' ? undefined : aberto} A={aberto === 'novo' ? [] : de(aberto)} S={S} hoje={hoje} aoFechar={() => abre(null)} />}
    </>
  )
}
function EditarCliente({ c, A, S, hoje, aoFechar }: { c?: Linha; A: Linha[]; S: Linha[]; hoje: Dia; aoFechar: () => void }) {
  const [nome, poeNome] = useState(nomeDe(c))
  const [fone, poeFone] = useState(textoDe(c?.v.fone))
  const [notas, poeNotas] = useState(textoDe(c?.v.notas))
  const w = zap(fone)
  const F = A.filter(a => a.v.estado === 'feito')
  return (
    <Dialogo titulo={c ? 'Cliente' : 'Novo cliente'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (!nome.trim()) return
          const v = { nome: nome.trim(), fone: fone.trim() || undefined, notas: notas.trim() || undefined }
          if (await fazer(gravar([c ? celulas(c.id, v) : novaLinhaDe('m-clientes', v)]), c ? undefined : 'Cliente guardado.')) aoFechar()
        }}
      >
        <Rotulo t="Nome">
          <input data-foco={c ? undefined : ''} className="campo" required maxLength={200} value={nome} onChange={e => poeNome(e.target.value)} />
        </Rotulo>
        <div>
          <Rotulo t="Telefone">
            <input className="campo" type="tel" maxLength={40} value={fone} onChange={e => poeFone(e.target.value)} />
          </Rotulo>
          {w && (
            <a href={`https://wa.me/${w}`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center gap-2 font-semibold text-tinta underline underline-offset-4">
              <MessageCircle size={18} aria-hidden /> Abrir no WhatsApp
            </a>
          )}
        </div>
        <Rotulo t="Observações">
          <textarea className="campo" rows={3} maxLength={5000} value={notas} onChange={e => poeNotas(e.target.value)} />
        </Rotulo>
        <footer className="flex items-center justify-between gap-3">
          {c ? (
            <Botao jeito="risco" onClick={() => (aoFechar(), fazer(excluir('linhas', c.id), 'Cliente na lixeira.'))}>
              Excluir
            </Botao>
          ) : (
            <span />
          )}
          <Botao type="submit" jeito="cheio" disabled={!nome.trim()}>
            Guardar
          </Botao>
        </footer>
      </form>
      {A.length > 0 && (
        <section className="mt-6 border-t border-linha pt-4">
          <h3 className="text-lg font-bold">Histórico</h3>
          {F.length > 0 && (
            <p className="text-ink2">
              {quantos(F.length, 'atendimento', 'atendimentos')}, {reais(F.reduce((s, a) => s + (numeroDe(a.v.valor) ?? 0), 0))} no total.
            </p>
          )}
          <ul className="mt-1">
            {[...A]
              .sort((a, b) => (textoDe(a.v.data) < textoDe(b.v.data) ? 1 : -1))
              .slice(0, 30)
              .map(a => (
                <li key={a.id} className="flex justify-between gap-3 border-b border-linha py-2 last:border-0">
                  <span className="min-w-0 wrap-anywhere">
                    {maiuscula(diaRelativo(textoDe(a.v.data), hoje))}
                    <span className="block text-[14.5px] text-ink2">{listaDe(a.v.servicos).map(s => nomeDe(S.find(x => x.id === s))).filter(Boolean).join(', ')}</span>
                  </span>
                  <span className="flex-none tabular-nums">{a.v.estado === 'feito' ? reais(numeroDe(a.v.valor) ?? 0) : textoDe(a.v.estado) || 'marcado'}</span>
                </li>
              ))}
          </ul>
        </section>
      )}
    </Dialogo>
  )
}

function Servicos({ S }: { S: Linha[] }) {
  const [aberto, abre] = useState<Linha | 'novo' | null>(null)
  return (
    <>
      <Botao jeito="cheio" className="mb-3" onClick={() => abre('novo')}>
        <Plus size={18} aria-hidden /> Serviço
      </Botao>
      <ul>
        {S.map(s => (
          <li key={s.id} className="border-b border-linha last:border-0">
            <button type="button" onClick={() => abre(s)} className="flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left">
              <span className="min-w-0">
                <span className="block font-semibold wrap-anywhere">{nomeDe(s) || 'Sem nome'}</span>
                <span className="block text-[14.5px] text-ink2">{numeroDe(s.v.min) ? `${numeroDe(s.v.min)} min` : 'Sem duração'}</span>
              </span>
              <span className="flex-none font-semibold tabular-nums">{numeroDe(s.v.preco) ? reais(numeroDe(s.v.preco)!) : 'Pôr preço'}</span>
            </button>
          </li>
        ))}
      </ul>
      {aberto && <EditarServico key={aberto === 'novo' ? 'novo' : aberto.id} s={aberto === 'novo' ? undefined : aberto} aoFechar={() => abre(null)} />}
    </>
  )
}
function EditarServico({ s, aoFechar }: { s?: Linha; aoFechar: () => void }) {
  const [nome, poeNome] = useState(nomeDe(s))
  const [min, poeMin] = useState(String(numeroDe(s?.v.min) ?? ''))
  const [preco, poePreco] = useState(reaisCampo(numeroDe(s?.v.preco)))
  const c = preco.trim() ? centavosDe(preco) : undefined
  return (
    <Dialogo titulo={s ? 'Serviço' : 'Novo serviço'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (!nome.trim() || c === null) return
          const v = { nome: nome.trim(), min: Number(min) || undefined, preco: c || undefined }
          if (await fazer(gravar([s ? celulas(s.id, v) : novaLinhaDe('m-servicos', v)]), s ? undefined : 'Serviço guardado.')) aoFechar()
        }}
      >
        <Rotulo t="Serviço">
          <input data-foco={s ? undefined : ''} className="campo" required maxLength={200} value={nome} onChange={e => poeNome(e.target.value)} />
        </Rotulo>
        <div className="grid grid-cols-2 gap-3">
          <Rotulo t="Preço (R$)">
            <input data-foco={s ? '' : undefined} className="campo" inputMode="decimal" placeholder="0,00" aria-invalid={c === null} value={preco} onChange={e => poePreco(e.target.value)} />
          </Rotulo>
          <Rotulo t="Duração (min)">
            <input className="campo" inputMode="numeric" value={min} onChange={e => poeMin(e.target.value.replace(/\D/g, ''))} />
          </Rotulo>
        </div>
        <footer className="flex items-center justify-between gap-3">
          {s ? (
            <Botao jeito="risco" onClick={() => (aoFechar(), fazer(excluir('linhas', s.id), 'Serviço na lixeira.'))}>
              Excluir
            </Botao>
          ) : (
            <span />
          )}
          <Botao type="submit" jeito="cheio" disabled={!nome.trim() || c === null}>
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

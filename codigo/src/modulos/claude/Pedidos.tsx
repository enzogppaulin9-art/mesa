import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { daqui } from '../../app/rota'
import { useHoje } from '../../app/aparelho'
import { bd } from '../../dados/banco'
import { dataCurta, diaRelativo, horaFalada, momento, somaDias } from '../../dados/datas'
import type { Entrada, Pedido } from '../../dados/esquema'
import { gravar } from '../../dados/gravar'
import { lojaPaginas } from '../../dados/vivo'
import { useCaderno } from '../../elo/caderno'
import { mostrar } from '../../motor/base'
import { quantos } from '../../motor/texto'
import { useSinc } from '../../sync/estado'
import { Botao, Dialogo, Nada, Rotulo } from '../../ui/ui'
import { abre, ordemNova } from '../paginas/arvore'
import { cancelar, criarMontada, lerPlanilha, lerSugestoes, mudancasDe, NOMES, pedirPlanilha, usePedidos, visto } from './pedidos'

export function Pedidos() {
  const L = usePedidos()
  const s = useSinc()
  if (!L) return <Cabeca titulo="Pedidos ao Claude" />
  const espera = L.filter(p => p.estado === 'espera')
  const R = L.filter(p => p.estado !== 'espera')
  return (
    <>
      <Cabeca titulo="Pedidos ao Claude" sobre="Você pede aqui, e o Claude responde pelo caderno online, na sua conta. Nada muda na Mesa sem você aceitar." />
      <div className="max-w-3xl">
        {espera.length > 0 && (
          <section className="mb-8 rounded-2xl bg-suave p-4">
            <p>
              {quantos(espera.length, 'pedido espera', 'pedidos esperam')}: {espera.map(p => NOMES[p.tipo].toLocaleLowerCase('pt-BR')).join(', ')}. {s.falta > 0 && s.erro ? 'Falta internet para enviar.' : 'O Claude responde quando o caderno online for aberto.'}
            </p>
            <p className="mt-3 flex flex-wrap gap-2">
              <Online />
              <Botao onClick={() => fazer(Promise.all(espera.map(cancelar)), espera.length > 1 ? 'Pedidos cancelados.' : 'Pedido cancelado.')}>Cancelar</Botao>
            </p>
          </section>
        )}
        {R.length ? R.map(p => <Resposta key={p.id} p={p} />) : !espera.length && <Nada>Nenhum pedido ainda. Eles nascem na Entrada (organizar), na Semana (comentar) e em Páginas, Nova (montar uma planilha).</Nada>}
      </div>
    </>
  )
}
export function Online() {
  const { url } = useSinc()
  if (!url) return null
  return (
    <a href={url} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center rounded-xl bg-azul px-4 font-semibold text-white hover:brightness-110">
      Abrir o caderno online
    </a>
  )
}
function Resposta({ p }: { p: Pedido }) {
  return (
    <section className="border-t border-linha py-6 first:border-0 first:pt-0">
      <header className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-xl font-bold">{NOMES[p.tipo]}</h2>
        <span className="text-[14.5px] text-ink2">{momento(p.criado)}</span>
      </header>
      {p.estado === 'erro' ? (
        <>
          <p>{p.resposta || 'O Claude não conseguiu responder.'}</p>
          <p className="mt-3 flex flex-wrap gap-2">
            <Botao onClick={() => fazer(gravar([{ tabela: 'pedidos', id: p.id, campos: { estado: 'espera', resposta: undefined } }]), 'Pedido de novo.')}>Pedir de novo</Botao>
            <Tirar p={p} />
          </p>
        </>
      ) : p.tipo === 'entrada' ? (
        <Organizar p={p} />
      ) : p.tipo === 'planilha' ? (
        <Montar p={p} />
      ) : (
        <>
          {p.alvo && (
            <p className="mb-2 text-[14.5px] text-ink2">
              Semana de {dataCurta(p.alvo)} a {dataCurta(somaDias(p.alvo, 6))}
            </p>
          )}
          <Texto s={p.resposta ?? ''} />
          <p className="mt-3 flex flex-wrap gap-2">
            {p.estado === 'pronto' && <Botao onClick={() => fazer(visto(p))}>Já li</Botao>}
            <Tirar p={p} />
          </p>
        </>
      )}
    </section>
  )
}
export const Texto = ({ s }: { s: string }) => (
  <div className="grid gap-3">
    {s
      .split(/\n{2,}/)
      .filter(x => x.trim())
      .map((x, i) => (
        <p key={i} className="whitespace-pre-line wrap-anywhere">
          {x.trim()}
        </p>
      ))}
  </div>
)
const Tirar = ({ p }: { p: Pedido }) => (
  <Botao jeito="risco" onClick={() => fazer(cancelar(p), 'Resposta apagada.')}>
    Apagar
  </Botao>
)

function Organizar({ p }: { p: Pedido }) {
  const hoje = useHoje()
  const mats = useCaderno()?.mats ?? []
  const E = useLiveQuery(async () => new Map((await bd.entrada.toArray()).filter(e => !e.lixo).map(e => [e.id, e] as [string, Entrada])), [])
  const S = useMemo(() => (E ? lerSugestoes(p.resposta ?? '', new Set(E.keys()), mats) : null), [E, p.resposta, mats])
  const [fora, poeFora] = useState<Set<string>>(new Set())
  if (!S || !E) return null
  if (!S.length)
    return (
      <>
        <p>{p.estado === 'visto' ? 'As sugestões já foram usadas.' : 'Não saiu nenhuma sugestão para o que ainda está na Entrada.'}</p>
        <p className="mt-3">
          <Tirar p={p} />
        </p>
      </>
    )
  const V = S.filter(s => !fora.has(s.ids[0]!))
  return (
    <>
      <p className="mb-2">Confira e desmarque o que não quiser. O que você escreveu vai junto, inteiro.</p>
      <ul>
        {S.map(s => (
          <li key={s.ids[0]} className="border-b border-linha last:border-0">
            <label className="flex min-h-14 items-start gap-3 py-3">
              <input
                type="checkbox"
                className="mt-0.5 size-6 flex-none accent-(--azul)"
                checked={!fora.has(s.ids[0]!)}
                onChange={e => poeFora(f => { const n = new Set(f); e.target.checked ? n.delete(s.ids[0]!) : n.add(s.ids[0]!); return n })}
              />
              <span className="min-w-0">
                <span className="block font-semibold wrap-anywhere">{s.titulo}</span>
                <span className="block text-[14.5px] text-ink2">
                  {s.faz === 'tarefa' ? 'Vira tarefa' : 'Vira página'}
                  {s.faz === 'tarefa' && (s.vence ? ` para ${diaRelativo(s.vence, hoje)}${s.hora ? `, ${horaFalada(s.hora)}` : ''}` : ', sem dia')}
                  {s.mat && `, ${mats.find(m => m.id === s.mat)?.nome}`}
                  {s.ids.length > 1 && `. Junta ${s.ids.length} anotações`}
                </span>
                <span className="mt-1 line-clamp-2 text-[14.5px] text-ink2 wrap-anywhere">{s.ids.map(i => E.get(i)!.texto).join(' / ')}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 flex flex-wrap gap-2">
        <Botao
          jeito="cheio"
          disabled={!V.length}
          onClick={() => fazer(gravar([...mudancasDe(V, E, ordemNova(lojaPaginas.dados)), { tabela: 'pedidos', id: p.id, campos: { estado: 'visto' } }]), `Pronto: ${quantos(V.length, 'sugestão usada', 'sugestões usadas')}.`)}
        >
          Usar {V.length === S.length ? 'todas' : V.length || ''}
        </Botao>
        <Tirar p={p} />
      </p>
    </>
  )
}
function Montar({ p }: { p: Pedido }) {
  const m = useMemo(() => lerPlanilha(p.resposta ?? ''), [p.resposta])
  const [vai, poe] = useState(false)
  if (!m)
    return (
      <>
        <p>Não consegui entender a planilha que o Claude montou. Descreva de outro jeito e peça de novo.</p>
        <p className="mt-3">
          <Tirar p={p} />
        </p>
      </>
    )
  return (
    <>
      <p className="mb-3">
        <b className="font-semibold">{m.nome}</b>, com {quantos(m.colunas.length, 'coluna', 'colunas')} e {quantos(m.linhas.length, 'linha', 'linhas')}.
      </p>
      <div className="overflow-x-auto rounded-xl border border-linha" tabIndex={0} role="region" aria-label="Como ela fica">
        <table className="w-full text-left text-[15px]">
          <thead>
            <tr className="bg-suave">
              {m.colunas.map(c => (
                <th key={c.id} className="px-3 py-2 font-semibold whitespace-nowrap">
                  {c.nome}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(m.linhas.length ? m.linhas.slice(0, 5) : [{} as (typeof m.linhas)[number]]).map((l, i) => (
              <tr key={i} className="border-t border-linha">
                {m.colunas.map(c => {
                  const v = l[c.id]
                  return (
                    <td key={c.id} className="px-3 py-2 whitespace-nowrap">
                      {v === undefined ? '\u00a0' : c.opcoes ? (Array.isArray(v) ? v : [v]).map(x => c.opcoes!.find(o => o.id === x)?.nome).join(', ') : typeof v === 'boolean' ? (v ? 'sim' : 'não') : mostrar(v as never, c)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {m.linhas.length > 5 && <p className="mt-1 text-[14.5px] text-ink2">e mais {m.linhas.length - 5}</p>}
      <p className="mt-3 flex flex-wrap gap-2">
        <Botao
          jeito="cheio"
          disabled={vai}
          onClick={async () => {
            poe(true)
            const leva = daqui()
            let id = ''
            if (await fazer(criarMontada(m, ordemNova(lojaPaginas.dados)).then(async i => ((id = i), void (await visto(p)))), 'Planilha criada em Páginas.')) leva(abre(id))
            poe(false)
          }}
        >
          {p.estado === 'visto' ? 'Criar outra igual' : 'Criar esta planilha'}
        </Botao>
        <Tirar p={p} />
      </p>
    </>
  )
}
export function Descrever({ aoFechar }: { aoFechar: () => void }) {
  const hoje = useHoje()
  const [t, poe] = useState('')
  return (
    <Dialogo titulo="Pedir uma planilha ao Claude" aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (t.trim().length < 10) return
          if (await fazer(pedirPlanilha(t, hoje), 'Pedido guardado. Ele responde quando o caderno online for aberto.')) {
            aoFechar()
            location.hash = '#/pedidos'
          }
        }}
      >
        <Rotulo t="O que ela precisa ter">
          <textarea data-foco className="campo" rows={5} maxLength={6000} placeholder="Ex.: controle dos livros da faculdade, com matéria, se já li, nota de 1 a 5 e data de devolução" value={t} onChange={e => poe(e.target.value)} />
        </Rotulo>
        <footer className="flex justify-end">
          <Botao type="submit" jeito="cheio" disabled={t.trim().length < 10}>
            Pedir
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

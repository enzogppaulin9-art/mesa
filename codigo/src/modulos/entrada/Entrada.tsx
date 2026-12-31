import { useLiveQuery } from 'dexie-react-hooks'
import { useFechado } from '../../app/tranca'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { abrirCaptura } from '../../app/janelas'
import { bd } from '../../dados/banco'
import { diaRelativo, hojeISO } from '../../dados/datas'
import { centavosDe, reais } from '../../dados/dinheiro'
import { FORMAS, type Entrada as Item } from '../../dados/esquema'
import { excluir, gravar, mudar } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { useCaderno } from '../../elo/caderno'
import { entende } from '../../motor/entende'
import { abre as abrePagina, ordemNova } from '../paginas/arvore'
import { lojaPaginas } from '../../dados/vivo'
import { ir } from '../../app/rota'
import { useSinc } from '../../sync/estado'
import { MAX_ENTRADA, pedirEntrada, usePedidos } from '../claude/pedidos'
import { Botao, CARTAO, Dialogo, Escolha, Lista, Nada, Rotulo, SoIcone } from '../../ui/ui'

type Filtro = 'tudo' | Item['tipo']
const NOME = { nota: 'Nota', ideia: 'Ideia', despesa: 'Gasto' }

export function Entrada() {
  const hoje = useHoje()
  const mats = useCaderno()?.mats
  const [f, poeF] = useState<Filtro>('tudo')
  const [aberta, abre] = useState<Item | null>(null)
  // Gastos agora moram em Dinheiro; os de antes ficam aqui até ele trazer, e somem se o PIN estiver fechado
  const fechada = useFechado('dinheiro')
  const L = useLiveQuery(async () => (await bd.entrada.orderBy('criado').reverse().toArray()).filter(e => !e.lixo && !(fechada && e.tipo === 'despesa')), [fechada])
  const { ligada } = useSinc()
  const pedido = usePedidos()?.find(p => p.tipo === 'entrada' && (p.estado === 'espera' || p.estado === 'pronto'))
  if (!L) return null
  const soltas = L.filter(e => e.tipo !== 'despesa')
  const V = L.filter(e => f === 'tudo' || e.tipo === f)
  const mes = L.filter(e => e.tipo === 'despesa' && e.dia?.slice(0, 7) === hoje.slice(0, 7))
  const soma = (r: boolean) => mes.filter(e => !!e.recebido === r).reduce((s, e) => s + (e.centavos ?? 0), 0)
  // A frase é lida de novo: "ligar para a vó sexta" já vira tarefa com dia
  const viraTarefa = (e: Item) => {
    const [l = '', ...r] = e.texto.split('\n')
    const p = entende('tarefa: ' + l, new Date(), mats)
    return fazer(
      gravar([
        { tabela: 'tarefas', id: novoId(), campos: { titulo: p.titulo.slice(0, 300), vence: p.vence, hora: p.hora, repete: p.repete, mat: p.mat, detalhe: r.join('\n').trim().slice(0, 5000) || undefined, estado: 'aberta' } },
        { tabela: 'entrada', id: e.id, campos: null },
      ]),
      p.vence ? `Virou tarefa para ${diaRelativo(p.vence, hoje)}.` : 'Virou tarefa, sem dia.',
    )
  }
  const viraPagina = async (e: Item) => {
    const [l = '', ...r] = e.texto.trim().split('\n')
    const id = novoId()
    // Primeira linha curta é o nome; texto corrido fica inteiro na página
    const curto = l.length <= 80
    const corpo = (curto ? r.join('\n').trim() : e.texto.trim()).split('\n').filter(s => s.trim())
    const ok = await fazer(
      gravar([
        { tabela: 'paginas', id, campos: { nome: curto ? l : l.slice(0, 60).replace(/\s+\S*$/, ''), tipo: 'texto', ordem: ordemNova(lojaPaginas.dados), blocos: corpo.map(t => ({ id: novoId(), type: 'paragraph', props: {}, content: [{ type: 'text', text: t, styles: {} }], children: [] })), texto: corpo.join('\n') } },
        { tabela: 'entrada', id: e.id, campos: null },
      ]),
      'Virou página.',
    )
    if (ok) ir(abrePagina(id))
  }
  return (
    <>
      <Cabeca titulo="Entrada" sobre="O que você capturou e ainda não tem lugar." />
      <div className="max-w-3xl">
        {L.length > 0 && (
          <Escolha
            rotulo="Mostrar"
            className="mb-5 max-w-lg"
            valor={f}
            muda={poeF}
            opcoes={[
              ['tudo', 'Tudo'],
              ['nota', 'Notas'],
              ['ideia', 'Ideias'],
              ...(L.some(e => e.tipo === 'despesa') ? ([['despesa', 'Gastos']] as [Filtro, string][]) : []),
            ]}
          />
        )}
        {ligada && soltas.length > 1 && (
          <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            {pedido ? (
              <Botao onClick={() => ir('pedidos')}>{pedido.estado === 'pronto' ? 'Ver as sugestões do Claude' : 'Pedido feito ao Claude'}</Botao>
            ) : (
              <>
                <Botao onClick={async () => (await fazer(pedirEntrada(soltas, hoje, mats ?? []))) && ir('pedidos')}>Pedir ao Claude para organizar</Botao>
                <span className="text-[14.5px] text-ink2">{soltas.length > MAX_ENTRADA ? `Vão as ${MAX_ENTRADA} mais novas.` : 'Ele sugere, e você decide.'} Gastos não vão.</span>
              </>
            )}
          </p>
        )}
        {f === 'despesa' && mes.length > 0 && (
          <p className="mb-4">
            Neste mês: <b>{reais(soma(false))}</b> gastos{soma(true) > 0 && <>, <b>{reais(soma(true))}</b> recebidos</>}.
          </p>
        )}
        {V.length ? (
          <Lista
            key={f}
            className={CARTAO}
            L={V}
            item={e => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-2 border-b border-linha py-2.5 last:border-0">
                <button type="button" onClick={() => abre(e)} className="min-h-11 min-w-0 flex-[1_1_260px] text-left">
                  <span className="line-clamp-4 whitespace-pre-line wrap-anywhere">{e.texto}</span>
                  <span className="mt-0.5 block text-[14.5px] text-ink2">
                    {e.tipo === 'despesa' ? `${e.recebido ? 'Recebi' : 'Gastei'} ${reais(e.centavos ?? 0)}${e.forma ? `, ${e.forma}` : ''}, ${diaRelativo(e.dia ?? hoje, hoje)}` : `${NOME[e.tipo]}, ${diaRelativo(hojeISO(e.criado), hoje)}`}
                  </span>
                </button>
                <span className="flex items-center gap-1">
                  {e.tipo !== 'despesa' && (
                    <>
                      <Botao onClick={() => viraTarefa(e)}>Virar tarefa</Botao>
                      <Botao onClick={() => viraPagina(e)}>Virar página</Botao>
                    </>
                  )}
                  <SoIcone rotulo={`Excluir ${e.texto.slice(0, 40)}`} onClick={() => fazer(excluir('entrada', e.id), 'Foi para a lixeira.')}>
                    <Trash2 size={19} aria-hidden />
                  </SoIcone>
                </span>
              </li>
            )}
          />
        ) : (
          <Nada>{L.length ? 'Nada deste tipo.' : 'Vazia. Capture uma nota ou uma ideia e decida depois o que fazer com ela.'}</Nada>
        )}
        {!L.length && (
          <Botao jeito="cheio" className="mt-4" onClick={() => abrirCaptura()}>
            Capturar
          </Botao>
        )}
      </div>
      {aberta && <EditarEntrada e={aberta} aoFechar={() => abre(null)} />}
    </>
  )
}

function EditarEntrada({ e, aoFechar }: { e: Item; aoFechar: () => void }) {
  const [v, poe] = useState(e)
  const [valor, poeValor] = useState(((e.centavos ?? 0) / 100).toFixed(2).replace('.', ','))
  const gasto = e.tipo === 'despesa'
  const c = centavosDe(valor)
  return (
    <Dialogo titulo={gasto ? (v.recebido ? 'Recebimento' : 'Gasto') : NOME[e.tipo]} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async ev => {
          ev.preventDefault()
          if (!v.texto.trim() || (gasto && c === null)) return
          const { texto, forma, dia, recebido } = v
          if (await fazer(mudar('entrada', e.id, { texto: texto.trim(), ...(gasto && { centavos: c!, forma, dia, recebido }) }))) aoFechar()
        }}
      >
        <Rotulo t={gasto ? 'Com o quê' : 'Texto'}>
          <textarea className="campo" rows={gasto ? 2 : 6} maxLength={20000} value={v.texto} onChange={x => poe({ ...v, texto: x.target.value })} />
        </Rotulo>
        {gasto && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Rotulo t="Valor (R$)">
                <input className="campo" inputMode="decimal" aria-invalid={c === null} value={valor} onChange={x => poeValor(x.target.value)} />
              </Rotulo>
              <Rotulo t="Dia">
                <input type="date" className="campo" required value={v.dia ?? ''} onChange={x => poe({ ...v, dia: x.target.value || undefined })} />
              </Rotulo>
            </div>
            <Escolha rotulo="Entrou ou saiu" valor={v.recebido ? 'entrou' : 'saiu'} opcoes={[['saiu', 'Gastei'], ['entrou', 'Recebi']]} muda={x => poe({ ...v, recebido: x === 'entrou' || undefined })} />
            <Rotulo t="Forma">
              <select className="campo" value={v.forma ?? ''} onChange={x => poe({ ...v, forma: (x.target.value || undefined) as Item['forma'] })}>
                <option value="">Não informar</option>
                {FORMAS.map(f => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </Rotulo>
          </>
        )}
        <footer className="flex justify-end">
          <Botao type="submit" jeito="cheio">
            Salvar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

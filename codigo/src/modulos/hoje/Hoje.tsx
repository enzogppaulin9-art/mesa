import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { instalar, useAparelho } from '../../app/aparelho'
import { aviso, fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { abrirCaptura } from '../../app/janelas'
import { ir } from '../../app/rota'
import { bd, leConf, poeConf } from '../../dados/banco'
import { usePaginas } from '../../dados/vivo'
import { diasSemCopia } from '../../dados/copia'
import { dataDe, dataFalada, diaRelativo, emDias, hojeISO, horaDe, horaFalada, maiuscula, mesCurto, semanaLonga, somaDias, type Dia } from '../../dados/datas'
import { revisoes, useCaderno, type Resumo } from '../../elo/caderno'
import { useSinc } from '../../sync/estado'
import { quantos } from '../../motor/texto'
import { Bloco, Botao, Ponto } from '../../ui/ui'
import { salvarBackup } from '../ajustes/backup'
import { Editar, type Rascunho } from '../tarefas/Editar'
import { ListaTarefas } from '../tarefas/Tarefas'
import { Agenda } from '../agenda/Agenda'
import { useMarcados, type Marcado } from '../atendimentos/usar'
import { HabitosDeHoje } from '../habitos/DeHoje'
import { MetasDeHoje } from '../metas/DeHoje'
import { ConviteDaSemana } from '../semana/DeHoje'
import { usePedidos } from '../claude/pedidos'
import { useConflitos } from '../sinc/conflitos'
import { useLigar, usePonte } from '../sinc/Sincronia'
import { TreinoDeHoje } from '../treino/DeHoje'
import { DasPlanilhas } from './DasPlanilhas'
import { Resto } from './Resto'

const DIAS_COPIA = 7
// Com a sincronização, os outros aparelhos já têm tudo
const DIAS_COPIA_LIGADA = 30

/* No celular é uma coluna só: agenda, tarefas e depois o resto. Na tela larga, duas; "contents" desfaz as duas no celular */
const COLUNA = 'max-lg:contents'
export function Hoje() {
  const { hoje, agora, instala, instalado } = useAparelho()
  const cad = useCaderno()
  const [aberta, abre] = useState<Rascunho | null>(null)
  const [mat, poeMat] = useState('')
  const L = useLiveQuery(async () => (await bd.tarefas.toArray()).filter(t => !t.lixo), [])
  const nova = useLiveQuery(async () => (await bd.entrada.toArray()).filter(e => !e.lixo && e.tipo !== 'despesa').length, [])
  const copia = useLiveQuery(() => diasSemCopia(), [hoje])
  const paginas = usePaginas()
  const marcados = useMarcados(hoje)
  if (!L || cad === undefined || nova === undefined || !paginas) return null

  const vazio = !L.some(t => t.estado === 'aberta') && !nova && !cad?.mats.length && !paginas.size
  return (
    <>
      <Cabeca curta titulo={dataFalada(hoje)} />
      {!vazio && <Resto T={L} hoje={hoje} />}
      <Recados copia={copia ?? null} instala={!!instala && !instalado} />
      {vazio ? (
        <Comeco />
      ) : (
        <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start lg:gap-x-5">
          <div className={COLUNA}>
            <div className="max-lg:order-1">
              <ConviteDaSemana />
              <Agenda T={L} cad={cad} marcados={marcados} hoje={hoje} agora={agora} abre={abre} />
            </div>
            <div className="max-lg:order-3">
              {cad && cad.mats.length > 0 && <Faculdade r={cad} hoje={hoje} criar={abre} />}
              <TreinoDeHoje />
              <HabitosDeHoje />
              <DasPlanilhas />
            </div>
          </div>
          <div className={COLUNA}>
            <Bloco
              titulo="Tarefas"
              className="max-lg:order-2"
              acao={
                <Botao className="max-md:min-h-10" onClick={() => abre({ vence: hoje, mat: mat || undefined })}>
                  <Plus size={18} aria-hidden />
                  Tarefa
                </Botao>
              }
            >
              <ListaTarefas L={L} hoje={hoje} mats={cad?.mats ?? []} abre={abre} mat={mat} poeMat={poeMat} passo={8} />
            </Bloco>
            <div className="max-lg:order-4">
              {nova > 0 && (
                <Bloco titulo="Entrada" acao={<Botao onClick={() => ir('entrada')}>Organizar</Botao>}>
                  <p>{quantos(nova, 'item espera', 'itens esperam')} um lugar.</p>
                </Bloco>
              )}
              <MetasDeHoje />
              <Proximos cad={cad} hoje={hoje} marcados={marcados} />
            </div>
          </div>
        </div>
      )}
      {aberta && <Editar t={aberta} hoje={hoje} aoFechar={() => abre(null)} />}
    </>
  )
}

/** O resumo do Caderno. Cada toque abre o próprio Caderno no lugar certo */
function Faculdade({ r, hoje, criar }: { r: Resumo; hoje: Dia; criar: (t: Rascunho) => void }) {
  const v = revisoes(r, hoje)
  const datas = [...r.datas].filter(d => d.tipo === 'entrega' || d.data >= hoje).sort((a, b) => (a.data < b.data ? -1 : 1)).slice(0, 3)
  const mat = (id: string) => r.mats.find(m => m.id === id)
  return (
    <section className="vidro vidro-pes mb-4 p-5 md:mb-5">
      <h2 className="text-2xl font-extrabold">{v.total ? `${quantos(v.total, 'cartão', 'cartões')} para revisar` : 'Revisão em dia'}</h2>
      {v.total > 0 && (
        <p className="mt-1">
          Cerca de {v.min} min.{' '}
          {Object.entries(v.mat)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([id, n]) => `${mat(id)?.nome ?? 'Sem matéria'} ${n}`)
            .join(', ')}
        </p>
      )}
      <p className="mt-4 flex flex-wrap gap-2">
        {v.total > 0 && (
          <Botao jeito="pes" onClick={() => ir('faculdade/estudo-tudo')}>
            Revisar
          </Botao>
        )}
        <Botao className="bg-pes2! hover:brightness-95" onClick={() => ir('faculdade')}>
          Abrir o Caderno
        </Botao>
        {r.pend > 0 && (
          <Botao className="bg-pes2! hover:brightness-95" onClick={() => ir('faculdade/agenda')}>
            {quantos(r.pend, 'aula sem nota', 'aulas sem nota')}
          </Botao>
        )}
      </p>
      {datas.length > 0 && (
        <ul className="mt-4 border-t border-ink/15 pt-2">
          {datas.map(d => (
            <li key={d.id} className="flex min-h-11 flex-wrap items-center gap-x-3">
              <span className="min-w-0 flex-1 wrap-anywhere">
                <b className="font-semibold">{d.titulo}</b>
                {mat(d.mat) && `, ${mat(d.mat)!.nome}`}, {emDias(d.data, hoje)}
              </span>
              <button type="button" className="min-h-11 rounded-lg px-1 font-semibold underline underline-offset-4" onClick={() => criar({ titulo: '', mat: d.mat || undefined, vence: d.data > somaDias(hoje, 1) ? somaDias(d.data, -1) : hoje, detalhe: `Para: ${d.titulo}` })}>
                Criar tarefa
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Provas, aulas e atendimentos dos próximos dias. As tarefas deles já estão na lista de tarefas */
function Proximos({ cad, hoje, marcados }: { marcados: Marcado[]; cad: Resumo | null; hoje: Dia }) {
  const mats = cad?.mats ?? []
  const D = Array.from({ length: 7 }, (_, i) => somaDias(hoje, i + 1)).flatMap(d => {
    const L: { k: string; h: string; no: ReactNode }[] = [
      ...(cad?.datas ?? []).filter(x => x.data === d).map(x => ({ k: x.id, h: '', no: <button type="button" className="min-h-9 text-left font-semibold wrap-anywhere" onClick={() => ir(x.mat ? 'faculdade/materia-' + x.mat : 'faculdade')}>{x.mat && <><Ponto cor={mats.find(m => m.id === x.mat)?.cor} /> </>}{x.titulo}</button> })),
      ...(cad?.aulas ?? [])
        .filter(a => hojeISO(a.dia ? a.ini + 6 * 36e5 : a.ini) === d && a.k !== 'outro')
        .map(a => ({ k: a.id, h: a.dia ? '' : horaDe(a.ini), no: <button type="button" className="min-h-9 text-left wrap-anywhere" onClick={() => ir('faculdade/agenda')}><Ponto cor={mats.find(m => m.id === a.mat)?.cor} /> {a.titulo}</button> })),
      ...marcados.filter(m => m.data === d).map(m => ({ k: m.id, h: m.hora || '~', no: <button type="button" className="min-h-9 text-left wrap-anywhere" onClick={() => ir('atendimentos/' + m.id)}>{m.nome}</button> })),
    ].sort((a, b) => (a.h < b.h ? -1 : +(a.h > b.h)))
    return L.length ? [{ d, L }] : []
  })
  if (!D.length) return null
  return (
    <Bloco titulo="Próximos dias">
      <ol>
        {D.map(({ d, L }) => (
          <li key={d} className="grid grid-cols-[52px_minmax(0,1fr)] gap-3 border-b border-linha py-2.5 last:border-0">
            <span className="text-center leading-tight" aria-label={`${maiuscula(semanaLonga(d))}, ${diaRelativo(d, hoje)}`}>
              <b className="block text-xl tabular-nums">{dataDe(d).getDate()}</b>
              <span className="text-[14px] text-ink2">{diaRelativo(d, hoje) === 'amanhã' ? 'amanhã' : `${semanaLonga(d).slice(0, 3)}${d.slice(5, 7) !== hoje.slice(5, 7) ? ` ${mesCurto(d)}` : ''}`}</span>
            </span>
            <ul>
              {L.slice(0, 6).map(l => (
                <li key={l.k} className="flex items-baseline gap-2">
                  {/^\d/.test(l.h) && <span className="flex-none text-[14.5px] text-ink2 tabular-nums">{horaFalada(l.h)}</span>}
                  {l.no}
                </li>
              ))}
              {L.length > 6 && <li className="text-[14.5px] text-ink2">e mais {L.length - 6}</li>}
            </ul>
          </li>
        ))}
      </ol>
    </Bloco>
  )
}

function Recados({ copia, instala }: { copia: number | null; instala: boolean }) {
  const [salvando, poe] = useState(false)
  const s = useSinc()
  const mats = useCaderno()?.mats ?? []
  const conflitos = useConflitos(mats)?.length ?? 0
  const respostas = usePedidos()?.filter(p => p.estado === 'pronto').length ?? 0
  const caixa = 'vidro mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 pr-2.5 pl-4 md:mb-5'
  return (
    <>
      {instala && (
        <div className={caixa}>
          <span>Instale a Mesa para abrir pelo ícone, em tela inteira.</span>
          <Botao jeito="pes" onClick={() => instalar()}>
            Instalar
          </Botao>
        </div>
      )}
      {conflitos > 0 && (
        <div className={caixa}>
          <span>{conflitos === 1 ? 'Um item mudou em dois aparelhos ao mesmo tempo.' : `${conflitos} itens mudaram em dois aparelhos ao mesmo tempo.`}</span>
          <Botao jeito="pes" onClick={() => ir('conflitos')}>
            Conferir
          </Botao>
        </div>
      )}
      {respostas > 0 && (
        <div className={caixa}>
          <span>{respostas === 1 ? 'O Claude respondeu a um pedido seu.' : `O Claude respondeu a ${respostas} pedidos seus.`}</span>
          <Botao jeito="pes" onClick={() => ir('pedidos')}>
            Ver
          </Botao>
        </div>
      )}
      {s.pronta && !s.ligada && <ConviteDeLigar caixa={caixa} />}
      {s.ligada && (s.erro === 'chave' || s.erro === 'pausado') && (
        <div className={caixa}>
          <span>{s.erro === 'chave' ? 'Este aparelho parou de sincronizar.' : 'O servidor da sincronização está dormindo.'}</span>
          <Botao jeito="pes" onClick={() => ir('ajustes')}>
            Ver em Ajustes
          </Botao>
        </div>
      )}
      {copia !== null && copia >= (s.ligada ? DIAS_COPIA_LIGADA : DIAS_COPIA) && (
        <div className={caixa}>
          <span>Faz {quantos(copia, 'dia', 'dias')} sem backup.</span>
          <Botao
            jeito="pes"
            disabled={salvando}
            onClick={async () => {
              poe(true)
              aviso(await salvarBackup())
              poe(false)
            }}
          >
            {salvando ? 'Preparando…' : 'Salvar backup'}
          </Botao>
        </div>
      )}
    </>
  )
}

/** Uma vez só, em quem já tem o Caderno ligado: a Mesa pode usar o mesmo caminho */
function ConviteDeLigar({ caixa }: { caixa: string }) {
  const p = usePonte()
  const { ligando, liga, pergunta } = useLigar()
  const nao = useLiveQuery(async () => !!(await leConf<boolean>('sem-convite')), [])
  if (!p || nao !== false) return pergunta || null
  return (
    <div className={caixa}>
      <span className="flex-[1_1_260px]">O seu Caderno já sincroniza neste aparelho. Quer que a Mesa também fique igual no celular e no tablet?</span>
      <span className="flex flex-wrap gap-2">
        <Botao jeito="pes" disabled={ligando} onClick={() => liga(p)}>
          {ligando ? 'Ligando…' : 'Ligar'}
        </Botao>
        <Botao jeito="texto" className="px-2!" onClick={() => fazer(poeConf('sem-convite', true), 'Certo. Fica em Ajustes, se mudar de ideia.')}>
          Agora não
        </Botao>
      </span>
      {pergunta}
    </div>
  )
}

function Comeco() {
  return (
    <div className="max-w-2xl">
      <h2 className="mt-2 text-2xl font-bold">Comece guardando uma coisa</h2>
      <p className="mt-2">Escreva do seu jeito. A Mesa entende dia, hora, valor e repetição, e você confere antes de guardar.</p>
      <ul className="mt-4 grid gap-2">
        {['Comprar corda de violão sexta', 'Almoço 32,50 pix', 'Regar as plantas toda segunda e quinta'].map(t => (
          <li key={t}>
            <button type="button" onClick={() => abrirCaptura(t)} className="vidro min-h-12 w-full px-4 text-left">
              {t}
            </button>
          </li>
        ))}
      </ul>
      <h2 className="mt-9 text-2xl font-bold">Traga o Caderno</h2>
      <p className="mt-2">Se ele já está instalado por este mesmo navegador, as revisões e as provas aparecem aqui sozinhas. Se não, abra-o por aqui e ligue ao caderno online.</p>
      <Botao jeito="cheio" className="mt-4" onClick={() => ir('faculdade')}>
        Abrir o Caderno
      </Botao>
    </div>
  )
}

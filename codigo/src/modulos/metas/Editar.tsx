import { useMemo, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { fechado, useTranca } from '../../app/tranca'
import { dataCurta } from '../../dados/datas'
import type { Valor } from '../../dados/esquema'
import { gravar } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { useBases, usePaginas } from '../../dados/vivo'
import { useCaderno } from '../../elo/caderno'
import { Botao, Dialogo, Rotulo } from '../../ui/ui'
import { useOpcoes } from '../nucleo/ganchos'
import { celulas, garantir, novaLinhaDe } from '../nucleo/modulo'
import { Fichas } from '../nucleo/pecas'
import { caminho, naOrdem, nomeDe } from '../paginas/arvore'
import { NOME as TREINOS } from '../treino/plano'
import { filhas, NOME_ALCANCE, NOME_MEDIDA, palpite, periodo, type Alcance, type Cfg, type Medida, type Meta } from './medidas'
import type { TudoMetas } from './usar'

const UNIDADE: Partial<Record<Medida, string>> = { km: 'km', treinos: 'treinos', foco: 'horas', cartoes: 'cartões', musicas: 'músicas', praticas: 'práticas', sobra: 'R$', gasto: 'R$', habito: '% dos dias' }
const SO_FOTO: Medida[] = ['musicas', 'marcos']
const numero = (s: string) => {
  const n = parseFloat(s.trim().replace(/^R\$\s*/i, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}
const escrito = (n?: number) => (n === undefined ? '' : String(n).replace('.', ','))
const vazios = (c: Cfg): Cfg => Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined && v !== '' && v !== false))
export const celulasDaMeta = (m: Partial<Meta> & { nome: string }): Record<string, Valor | undefined> => {
  const cfg = vazios(m.cfg ?? {})
  return {
    nome: m.nome.trim().slice(0, 200),
    alcance: m.alcance,
    mae: m.mae ? [m.mae] : undefined,
    ini: m.ini,
    fim: m.fim,
    repete: m.repete || undefined,
    medida: m.medida,
    detalhe: Object.keys(cfg).length ? JSON.stringify(cfg) : undefined,
    alvo: m.medida === 'marcos' ? undefined : m.alvo,
    unid: m.unid?.trim() || undefined,
    notas: m.notas?.trim() || undefined,
  }
}

export function EditarMeta({ m, x, aoFechar, aoCriar }: { m: Partial<Meta>; x: TudoMetas; aoFechar: () => void; aoCriar?: (id: string) => void }) {
  const hoje = useHoje()
  const mats = useCaderno()?.mats ?? []
  const nova = !m.id
  const [nome, poeNome] = useState(m.nome ?? '')
  // O que a pessoa mexeu vale mais que o palpite tirado do nome
  const [mao, poeMao] = useState<Partial<Meta>>(m)
  const p = useMemo(() => (nova ? palpite(nome, mats, hoje) : {}), [nova, nome, mats, hoje])
  const [alvo, poeAlvo] = useState<string | null>(m.alvo === undefined ? null : escrito(m.alvo))
  const [de, poeDe] = useState(escrito(m.cfg?.de))
  const [faltou, poeFaltou] = useState(false)
  const v = { alcance: 'mes' as Alcance, medida: 'mao' as Medida, ...p, ...mao }
  const cfg: Cfg = mao.cfg ?? (mao.medida && mao.medida !== p.medida ? {} : (p.cfg ?? {}))
  const { medida, alcance } = v
  const repete = !!v.repete && alcance !== 'livre' && !SO_FOTO.includes(medida)
  const datas = v.ini && v.fim ? { ini: v.ini, fim: v.fim } : alcance === 'livre' ? { ini: hoje, fim: periodo('mes', hoje).fim } : periodo(alcance, hoje)
  const muda = (c: Partial<Meta>) => poeMao(a => ({ ...a, ...c }))
  const mudaCfg = (c: Cfg) => muda({ cfg: { ...cfg, ...c } })
  const alvoEscrito = alvo ?? escrito(p.alvo ?? (medida === 'habito' ? 80 : undefined))
  const a = numero(alvoEscrito)
  const vale = medida === 'marcos' || (a !== undefined && (medida === 'mao' ? a !== (numero(de) ?? 0) : a > 0))
  const falta = !vale ? 'Escreva o alvo em número.' : medida === 'habito' && !cfg.habito ? 'Escolha o hábito.' : medida === 'planilha' && !cfg.base ? 'Escolha a planilha.' : datas.fim < datas.ini ? 'O fim vem antes do começo.' : ''
  // Uma meta não pode ficar dentro de si mesma nem do que já está dentro dela
  const dentro = (id: string): string[] => [id, ...filhas({ id }, x.M).flatMap(f => (f.id === m.id ? [] : dentro(f.id)))]
  const proibidas = new Set(m.id ? dentro(m.id) : [])
  const maes = x.M.filter(o => o.estado === 'ativa' && !proibidas.has(o.id) && !x.A.get(o.id)?.trancada)
  const unid = medida === 'mao' ? v.unid : (medida === 'musicas' && cfg.pct) || (medida === 'planilha' && cfg.op === 'parte') ? '%' : UNIDADE[medida]
  return (
    <Dialogo titulo={nova ? 'Nova meta' : 'Meta'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (!nome.trim()) return
          if (falta) return poeFaltou(true)
          const c = celulasDaMeta({ ...v, nome, medida, alcance, repete, ...datas, alvo: a, cfg: { ...cfg, ...(medida === 'mao' && { de: numero(de) || undefined }) } })
          const id = m.id ?? novoId()
          await garantir('metas')
          if (await fazer(gravar([nova ? novaLinhaDe('m-metas', { ...c, estado: 'ativa' }, id) : celulas(id, c)]), nova ? 'Meta criada.' : undefined)) {
            aoFechar()
            if (nova) aoCriar?.(id)
          }
        }}
      >
        <Rotulo t="O que você quer alcançar">
          <input className="campo" required maxLength={200} value={nome} onChange={e => poeNome(e.target.value)} placeholder="Correr 40 km por mês" {...(nova && { 'data-foco': true })} />
        </Rotulo>
        <Rotulo t="Como medir">
          <select className="campo" value={medida} onChange={e => muda({ medida: e.target.value as Medida, cfg: {} })}>
            {(Object.keys(NOME_MEDIDA) as Medida[]).map(k => (
              <option key={k} value={k}>
                {NOME_MEDIDA[k]}
              </option>
            ))}
          </select>
        </Rotulo>
        <Detalhe medida={medida} cfg={cfg} muda={mudaCfg} x={x} mats={mats} />
        {medida === 'marcos' ? (
          <p className="text-ink2">Cada meta menor, tarefa ou hábito que você ligar a esta vale uma parte igual.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Rotulo t={`${medida === 'gasto' ? 'No máximo' : 'Alvo'}${unid && medida !== 'mao' ? ` (${unid})` : ''}`}>
              <input className="campo text-xl! font-semibold tabular-nums" inputMode="decimal" maxLength={14} aria-invalid={faltou && !vale} value={alvoEscrito} onChange={e => poeAlvo(e.target.value)} />
            </Rotulo>
            {medida === 'mao' && (
              <>
                <Rotulo t="De quê">
                  <input className="campo" maxLength={20} placeholder="livros" value={v.unid ?? ''} onChange={e => muda({ unid: e.target.value })} />
                </Rotulo>
                <Rotulo t="Começa em">
                  <input className="campo tabular-nums" inputMode="decimal" maxLength={14} placeholder="0" value={de} onChange={e => poeDe(e.target.value)} />
                </Rotulo>
              </>
            )}
          </div>
        )}
        <Fichas rotulo="Prazo" obriga valor={alcance} opcoes={(Object.keys(NOME_ALCANCE) as Alcance[]).map(id => ({ id, nome: NOME_ALCANCE[id] }))} muda={k => k && muda({ alcance: k, ini: undefined, fim: undefined, ...(k === 'livre' && datas) })} />
        {alcance === 'livre' || (v.ini && v.fim && !repete) ? (
          <div className="grid grid-cols-2 gap-3">
            <Rotulo t="De">
              <input type="date" required className="campo" value={datas.ini} onChange={e => muda({ ini: e.target.value, fim: datas.fim })} />
            </Rotulo>
            <Rotulo t="Até">
              <input type="date" required className="campo" value={datas.fim} onChange={e => muda({ ini: datas.ini, fim: e.target.value })} />
            </Rotulo>
          </div>
        ) : (
          <p className="-mt-2 text-[15px] text-ink2">
            De {dataCurta(datas.ini)} a {dataCurta(datas.fim)}
            {repete && ', e recomeça do zero depois'}.
          </p>
        )}
        {alcance !== 'livre' && !SO_FOTO.includes(medida) && (
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="size-6 flex-none accent-(--acento)" checked={repete} onChange={e => muda({ repete: e.target.checked })} />
            Recomeçar {alcance === 'semana' ? 'toda semana' : `todo ${NOME_ALCANCE[alcance].toLowerCase()}`}
          </label>
        )}
        {(maes.length > 0 || v.mae) && (
          <Rotulo t="Faz parte de">
            <select className="campo" value={maes.some(o => o.id === v.mae) ? v.mae : ''} onChange={e => muda({ mae: e.target.value || undefined })}>
              <option value="">Nenhuma outra meta</option>
              {maes.map(o => (
                <option key={o.id} value={o.id}>
                  {o.nome}
                </option>
              ))}
            </select>
          </Rotulo>
        )}
        <Rotulo t="Observações">
          <textarea className="campo" rows={2} maxLength={5000} value={v.notas ?? ''} onChange={e => muda({ notas: e.target.value })} />
        </Rotulo>
        {faltou && falta && (
          <p role="alert" className="text-alerta">
            {falta}
          </p>
        )}
        <footer className="flex justify-end">
          <Botao type="submit" jeito="cheio">
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

/** O que cada medida precisa saber a mais */
function Detalhe({ medida, cfg, muda, x, mats }: { medida: Medida; cfg: Cfg; muda: (c: Cfg) => void; x: TudoMetas; mats: { id: string; nome: string; cor: number }[] }) {
  const niveis = useOpcoes('m-musicas', 'nivel')
  const bhs = useOpcoes('m-musicas', 'bh')
  const categorias = useOpcoes('m-dinheiro', 'categoria')
  if (medida === 'foco')
    return mats.length || cfg.sobre ? (
      <Rotulo t="De qual matéria">
        <select className="campo" value={cfg.mat ?? ''} onChange={e => muda({ mat: e.target.value || undefined, sobre: mats.find(m => m.id === e.target.value)?.nome })}>
          <option value="">Todas, e outros assuntos</option>
          {cfg.mat && !mats.some(m => m.id === cfg.mat) && <option value={cfg.mat}>{cfg.sobre ?? 'Matéria que saiu do Caderno'}</option>}
          {mats.map(m => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
      </Rotulo>
    ) : null
  if (medida === 'treinos')
    return (
      <Rotulo t="Quais treinos">
        <select className="campo" value={cfg.tipo ?? ''} onChange={e => muda({ tipo: e.target.value || undefined })}>
          <option value="">Todos</option>
          {Object.entries(TREINOS).map(([k, n]) => (
            <option key={k} value={k}>
              Só {n}
            </option>
          ))}
        </select>
      </Rotulo>
    )
  if (medida === 'musicas') {
    const escala = (rotulo: string, L: { id: string; nome: string }[], valor: string | undefined, poe: (s: string | undefined) => void) => (
      <Rotulo t={rotulo}>
        <select className="campo" value={valor ?? ''} onChange={e => poe(e.target.value || undefined)}>
          <option value="">Tanto faz</option>
          {L.map((o, i) => (
            <option key={o.id} value={o.id}>
              {o.nome}
              {i < L.length - 1 && ' ou acima'}
            </option>
          ))}
        </select>
      </Rotulo>
    )
    return (
      <div className="grid gap-3">
        <div className="grid grid-cols-2 gap-3">
          {escala('Nível', niveis, cfg.nivel, nivel => muda({ nivel }))}
          {escala('Base harmônica', bhs, cfg.bh, bh => muda({ bh }))}
        </div>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-6 flex-none accent-(--acento)" checked={!!cfg.pronta} onChange={e => muda({ pronta: e.target.checked || undefined })} />
          Só com solo e percepção harmônica prontos
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-6 flex-none accent-(--acento)" checked={!!cfg.pct} onChange={e => muda({ pct: e.target.checked || undefined })} />
          Contar em % do repertório
        </label>
      </div>
    )
  }
  if (medida === 'gasto')
    return (
      <Rotulo t="Em quê">
        <select className="campo" value={cfg.cat ?? ''} onChange={e => muda({ cat: e.target.value || undefined })}>
          <option value="">Todos os gastos</option>
          {categorias.map(c => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </Rotulo>
    )
  if (medida === 'habito')
    return x.fonte.habitos.H.length ? (
      <Rotulo t="Qual hábito">
        <select className="campo" value={cfg.habito ?? ''} onChange={e => muda({ habito: e.target.value || undefined })}>
          <option value="">Escolha</option>
          {x.fonte.habitos.H.map(h => (
            <option key={h.id} value={h.id}>
              {h.nome}
            </option>
          ))}
        </select>
      </Rotulo>
    ) : (
      <p className="text-ink2">Você ainda não tem hábitos. Crie um em Hábitos e volte aqui.</p>
    )
  if (medida === 'planilha') return <DePlanilha cfg={cfg} muda={muda} />
  return null
}

function DePlanilha({ cfg, muda }: { cfg: Cfg; muda: (c: Cfg) => void }) {
  const P = usePaginas()
  const B = useBases()
  const tranca = useTranca()
  const L = useMemo(
    () =>
      [...(P?.values() ?? [])]
        .filter(p => p.tipo === 'planilha' && !p.lixo && !p.modelo && !fechado(p.modulo) && !['habitos', 'metas', 'semana', 'psicologa'].includes(p.modulo ?? '') && B?.has(p.id))
        .sort((a, b) => +!!a.modulo - +!!b.modulo || naOrdem(a, b)),
    [P, B, tranca],
  )
  const C = (cfg.base && B?.get(cfg.base)?.colunas) || []
  const numeros = C.filter(c => ['numero', 'moeda', 'formula', 'resumo'].includes(c.tipo))
  const datas = C.filter(c => c.tipo === 'data')
  const filtros = C.filter(c => (c.tipo === 'escolha' || c.tipo === 'varias' ? c.opcoes?.length : c.tipo === 'caixa'))
  const op = cfg.op ?? 'conta'
  const conta = op === 'conta' || op === 'parte'
  const alvo = cfg.se && filtros.find(c => c.id === cfg.se!.col)
  return (
    <div className="grid gap-3">
      <Rotulo t="Qual planilha">
        <select
          className="campo"
          value={cfg.base ?? ''}
          onChange={e => {
            const D = B?.get(e.target.value)?.colunas ?? []
            muda({ base: e.target.value || undefined, op: 'conta', col: undefined, se: undefined, data: D.find(c => c.tipo === 'data')?.id })
          }}
        >
          <option value="">Escolha</option>
          {L.map(p => (
            <option key={p.id} value={p.id}>
              {[...caminho(P!, p.id), p].map(nomeDe).join(', ')}
            </option>
          ))}
        </select>
      </Rotulo>
      {cfg.base && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Rotulo t="Conta">
              <select className="campo" value={op} onChange={e => muda({ op: e.target.value as Cfg['op'], ...(!['conta', 'parte'].includes(e.target.value) && !cfg.col && { col: numeros[0]?.id }) })}>
                <option value="conta">Quantas linhas</option>
                <option value="parte">% das linhas</option>
                {numeros.length > 0 && (
                  <>
                    <option value="soma">Soma</option>
                    <option value="media">Média</option>
                    <option value="max">Maior valor</option>
                  </>
                )}
              </select>
            </Rotulo>
            {!conta && (
              <Rotulo t="Da coluna">
                <select className="campo" value={cfg.col ?? ''} onChange={e => muda({ col: e.target.value })}>
                  {numeros.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </Rotulo>
            )}
          </div>
          {filtros.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              <Rotulo t="Só quando">
                <select
                  className="campo"
                  value={cfg.se?.col ?? ''}
                  onChange={e => {
                    const c = filtros.find(c => c.id === e.target.value)
                    muda({ se: c && { col: c.id, v: c.tipo === 'caixa' ? true : c.opcoes![0]!.id } })
                  }}
                >
                  <option value="">Todas as linhas</option>
                  {filtros.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </Rotulo>
              {alvo && (
                <Rotulo t="For">
                  <select className="campo" value={String(cfg.se!.v)} onChange={e => muda({ se: { col: alvo.id, v: alvo.tipo === 'caixa' ? e.target.value === 'true' : e.target.value } })}>
                    {(alvo.tipo === 'caixa' ? [['true', 'Marcada'], ['false', 'Desmarcada']] : alvo.opcoes!.map(o => [o.id, o.nome])).map(([id, n]) => (
                      <option key={id} value={id}>
                        {n}
                      </option>
                    ))}
                  </select>
                </Rotulo>
              )}
            </div>
          )}
          {datas.length > 0 && (op === 'conta' || op === 'soma') && (
            <Rotulo t="Dia de cada linha">
              <select className="campo" value={cfg.data ?? ''} onChange={e => muda({ data: e.target.value || undefined })}>
                {datas.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
                <option value="">Não olhar o dia</option>
              </select>
            </Rotulo>
          )}
        </>
      )}
    </div>
  )
}

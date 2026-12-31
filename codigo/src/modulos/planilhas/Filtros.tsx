import { ArrowDownAZ, ArrowUpAZ, Plus, Trash2, X } from 'lucide-react'
import { useId } from 'react'
import { fazer } from '../../app/avisos'
import { useJa } from '../../app/ja'
import type { Base, Coluna, Grupo, Regra, Valor, Visao } from '../../dados/esquema'
import { mudar } from '../../dados/gravar'
import { ehGrupo, feitio, OPS, OPS_DE, type Op } from '../../motor/filtro'
import { lerNumero } from '../../motor/formula'
import { Botao, Dialogo, Escolha, Nada, SoIcone } from '../../ui/ui'

export const mudarVisao = (v: Visao, campos: Partial<Omit<Visao, 'id' | 'criado' | 'mod' | 'r' | 'base'>>) => fazer(mudar('visoes', v.id, campos))
export const filtraveis = (b: Base) => b.colunas.filter(c => c.tipo !== 'relacao' || c.rel)

/** Filtro da visão: regras juntas por E ou por OU, e grupos dentro de grupos */
export function Filtrar({ b, visao, aoFechar }: { b: Base; visao: Visao; aoFechar: () => void }) {
  const [filtro, poeFiltro] = useJa(visao.filtro, x => mudarVisao(visao, { filtro: x }))
  const g: Grupo = filtro ?? { e: 'e', L: [] }
  const poe = (x: Grupo) => poeFiltro(x.L.length ? x : undefined)
  return (
    <Dialogo titulo="Filtrar" aoFechar={aoFechar}>
      {!g.L.length && <Nada>Sem filtro: todas as linhas aparecem.</Nada>}
      <UmGrupo b={b} g={g} poe={poe} fundo={0} />
      <footer className="mt-5 flex justify-between gap-2">
        {g.L.length ? (
          <Botao jeito="risco" onClick={() => poeFiltro(undefined)}>
            Limpar
          </Botao>
        ) : (
          <span />
        )}
        <Botao jeito="cheio" onClick={aoFechar}>
          Pronto
        </Botao>
      </footer>
    </Dialogo>
  )
}

function UmGrupo({ b, g, poe, fundo, tira }: { b: Base; g: Grupo; poe: (g: Grupo) => void; fundo: number; tira?: () => void }) {
  const troca = (i: number, x: Regra | Grupo | null) => poe({ ...g, L: x ? g.L.map((y, k) => (k === i ? x : y)) : g.L.filter((_, k) => k !== i) })
  const regra = (): Regra => {
    const c = filtraveis(b)[0]!
    return { col: c.id, op: OPS_DE[feitio(c)][0]! }
  }
  return (
    <div className={fundo ? 'rounded-xl bg-suave p-3' : ''}>
      {(g.L.length > 1 || fundo > 0) && (
        <div className="mb-2 flex items-center gap-2">
          <Escolha rotulo="Como juntar as regras" className={`flex-1 ${fundo ? 'bg-papel!' : ''}`} valor={g.e} opcoes={[['e', 'Todas valem (E)'], ['ou', 'Basta uma (OU)']]} muda={e => poe({ ...g, e })} />
          {tira && (
            <SoIcone rotulo="Tirar grupo" onClick={tira}>
              <Trash2 size={18} aria-hidden />
            </SoIcone>
          )}
        </div>
      )}
      <ul className="grid gap-3">
        {g.L.map((x, i) => (
          <li key={i}>{ehGrupo(x) ? <UmGrupo b={b} g={x} poe={y => troca(i, y)} fundo={fundo + 1} tira={() => troca(i, null)} /> : <UmaRegra b={b} r={x} poe={y => troca(i, y)} />}</li>
        ))}
      </ul>
      <p className="mt-3 flex flex-wrap gap-2">
        <Botao className={fundo ? 'bg-papel!' : ''} onClick={() => poe({ ...g, L: [...g.L, regra()] })}>
          <Plus size={18} aria-hidden /> Regra
        </Botao>
        {fundo < 2 && g.L.length > 0 && (
          <Botao className={fundo ? 'bg-papel!' : ''} onClick={() => poe({ ...g, L: [...g.L, { e: g.e === 'e' ? 'ou' : 'e', L: [regra()] }] })}>
            <Plus size={18} aria-hidden /> Grupo
          </Botao>
        )}
      </p>
    </div>
  )
}

function UmaRegra({ b, r, poe }: { b: Base; r: Regra; poe: (r: Regra | null) => void }) {
  const c = b.colunas.find(k => k.id === r.col)
  const ops = c ? OPS_DE[feitio(c)] : []
  return (
    <div className="grid grid-cols-[1fr_44px] gap-1.5">
      <div className="grid gap-1.5 sm:grid-cols-2">
        <select
          className="campo"
          aria-label="Coluna"
          value={c ? r.col : ''}
          onChange={e => {
            const n = b.colunas.find(k => k.id === e.target.value)!
            const O = OPS_DE[feitio(n)]
            poe({ col: n.id, op: O.includes(r.op as Op) && c && feitio(n) === feitio(c) && feitio(n) !== 'escolha' ? r.op : O[0]! })
          }}
        >
          {!c && <option value="">Coluna apagada</option>}
          {filtraveis(b).map(k => (
            <option key={k.id} value={k.id}>
              {k.nome}
            </option>
          ))}
        </select>
        <select className="campo" aria-label="Condição" value={r.op} onChange={e => poe({ ...r, op: e.target.value, ...(OPS[e.target.value as Op].semValor ? { v: undefined } : {}) })}>
          {ops.map(o => (
            <option key={o} value={o}>
              {OPS[o].nome}
            </option>
          ))}
        </select>
      </div>
      <SoIcone rotulo="Tirar regra" onClick={() => poe(null)}>
        <X size={18} aria-hidden />
      </SoIcone>
      {c && !OPS[r.op as Op]?.semValor && <Quanto c={c} v={r.v} poe={v => poe({ ...r, v })} />}
    </div>
  )
}

function Quanto({ c, v, poe }: { c: Coluna; v?: Valor; poe: (v: Valor | undefined) => void }) {
  const id = useId()
  const f = feitio(c)
  if (f === 'escolha') {
    const tem = new Set(Array.isArray(v) ? v : [])
    return (
      <div role="group" aria-label={`Opções de ${c.nome}`} className="flex flex-wrap gap-1.5">
        {c.opcoes?.map(o => (
          <label key={o.id} className={`flex min-h-10 items-center gap-2 rounded-lg border-[1.5px] px-2.5 text-[15px] has-focus-visible:outline-3 has-focus-visible:outline-tinta ${tem.has(o.id) ? 'border-acento bg-forte font-semibold' : 'border-linha'}`}>
            <input type="checkbox" className="sr-only" checked={tem.has(o.id)} onChange={() => poe(tem.has(o.id) ? [...tem].filter(x => x !== o.id) : [...tem, o.id])} />
            <i aria-hidden className="size-2.5 rounded-[4px]" style={{ background: `var(--m${o.cor})` }} />
            {o.nome}
          </label>
        ))}
      </div>
    )
  }
  if (f === 'data') return <input className="campo" type="date" aria-label="Data" value={typeof v === 'string' ? v : ''} onChange={e => poe(e.target.value || undefined)} />
  const mostra = typeof v === 'number' ? (c.tipo === 'moeda' ? v / 100 : c.fmt === 'porcento' ? v * 100 : v).toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: 8 }) : ((v as string) ?? '')
  // O campo é novo a cada valor guardado, para não brigar com quem está digitando
  return (
    <input
      key={id + mostra}
      className="campo"
      aria-label="Valor"
      placeholder={c.fmt === 'porcento' ? 'Em %' : 'Valor'}
      inputMode={f === 'numero' ? 'decimal' : undefined}
      defaultValue={mostra}
      onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
      onBlur={e => {
        const s = e.target.value.trim()
        if (s === mostra) return
        if (!s) return poe(undefined)
        if (f !== 'numero') return poe(s)
        const n = lerNumero(s.replace('%', ''))
        poe(n === null ? undefined : c.tipo === 'moeda' ? Math.round(n * 100) : c.fmt === 'porcento' ? n / 100 : n)
      }}
    />
  )
}

/** Ordem por várias colunas: a segunda desempata a primeira */
export function Ordenar({ b, visao, aoFechar }: { b: Base; visao: Visao; aoFechar: () => void }) {
  const [ordens, poeOrdens] = useJa(visao.ordens, x => mudarVisao(visao, { ordens: x }))
  const O = ordens ?? []
  const poe = (L: typeof O) => poeOrdens(L.length ? L : undefined)
  const livres = filtraveis(b).filter(c => !O.some(o => o.col === c.id))
  return (
    <Dialogo titulo="Ordenar" aoFechar={aoFechar}>
      {!O.length && <Nada>As linhas estão na ordem em que foram criadas.</Nada>}
      <ul className="grid gap-2">
        {O.map((o, i) => (
          <li key={o.col} className="flex items-center gap-1.5">
            <select className="campo" aria-label={i ? 'Depois por' : 'Ordenar por'} value={o.col} onChange={e => poe(O.map((x, k) => (k === i ? { ...x, col: e.target.value } : x)))}>
              {b.colunas.filter(c => c.id === o.col || livres.includes(c)).map(c => (
                <option key={c.id} value={c.id}>
                  {i ? 'depois ' : ''}
                  {c.nome}
                </option>
              ))}
            </select>
            <Botao className="flex-none" onClick={() => poe(O.map((x, k) => (k === i ? { col: x.col, ...(x.desc ? {} : { desc: true }) } : x)))}>
              {o.desc ? <ArrowUpAZ size={18} aria-hidden /> : <ArrowDownAZ size={18} aria-hidden />}
              {o.desc ? 'Decrescente' : 'Crescente'}
            </Botao>
            <SoIcone rotulo="Tirar" onClick={() => poe(O.filter((_, k) => k !== i))}>
              <X size={18} aria-hidden />
            </SoIcone>
          </li>
        ))}
      </ul>
      <footer className="mt-4 flex justify-between gap-2">
        <Botao disabled={!livres.length || O.length >= 10} onClick={() => poe([...O, { col: livres[0]!.id }])}>
          <Plus size={18} aria-hidden /> Coluna
        </Botao>
        <Botao jeito="cheio" onClick={aoFechar}>
          Pronto
        </Botao>
      </footer>
    </Dialogo>
  )
}

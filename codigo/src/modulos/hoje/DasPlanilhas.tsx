import { useMemo, useState } from 'react'
import { fazer } from '../../app/avisos'
import type { Base } from '../../dados/esquema'
import { useMotor } from '../../dados/useMotor'
import { useBases, usePaginas } from '../../dados/vivo'
import { colTitulo, Data, mostrar } from '../../motor/base'
import { Bloco } from '../../ui/ui'
import { abre, caminho, naOrdem, nomeDe } from '../paginas/arvore'
import { mudarCelula } from '../planilhas/acoes'
import { ir } from '../../app/rota'
import { fechado, useTranca } from '../../app/tranca'
import { Ficha } from '../planilhas/Ficha'

/** As linhas de hoje das planilhas que ele escolheu mostrar aqui */
export function DasPlanilhas() {
  const P = usePaginas()
  const B = useBases()
  const tranca = useTranca()
  const L = useMemo(() => [...(B?.values() ?? [])].flatMap(b => {
    const p = b.hoje && P?.get(b.id)
    return p && !p.lixo && !p.modelo && !fechado(p.modulo) ? [p] : []
  }).sort(naOrdem), [P, B, tranca])
  return L.map(p => {
    const pai = caminho(P!, p.id).at(-1)
    return <DoDia key={p.id} id={p.id} nome={pai ? nomeDe(pai) : nomeDe(p)} base={B!.get(p.id)!} />
  })
}
function DoDia({ id, nome, base }: { id: string; nome: string; base: Base }) {
  const a = useMotor(id)
  const [aberta, poe] = useState<string | null>(null)
  if (!a) return null
  const { motor: m, p } = a
  const d = base.colunas.find(c => c.id === base.hoje!.data)
  const e = base.colunas.find(c => c.id === base.hoje!.estado)
  if (!d) return null
  const I = p.linhas.flatMap((_, i) => {
    const v = m.valor(id, i, d.id)
    return v instanceof Data && v.iso === m.hoje ? [i] : []
  })
  if (!I.length) return aberta ? <Ficha a={a} id={aberta} aoFechar={() => poe(null)} /> : null
  const t = colTitulo(base)
  // Mais dois campos curtos ajudam a saber do que se trata: tipo e duração, por exemplo
  const mais = base.colunas.filter(c => c.id !== t.id && c.id !== d.id && c.id !== e?.id && ['escolha', 'numero', 'moeda'].includes(c.tipo) && !/^dia/i.test(c.nome)).slice(0, 3)
  return (
    <Bloco titulo={nome} acao={<button type="button" onClick={() => ir(abre(id))} className="min-h-11 rounded-xl px-2 font-semibold text-tinta underline underline-offset-4">Abrir</button>}>
      <ul>
        {I.map(i => {
          const l = p.linhas[i]!
          const v = e && l.v[e.id]
          return (
            <li key={l.id} className="flex min-h-13 items-center gap-3 border-b border-linha py-1.5 last:border-0">
              {e?.tipo === 'caixa' && <input type="checkbox" aria-label={`${m.titulo(id, i)}: ${e.nome}`} className="size-6 flex-none accent-(--acento)" checked={v === true} onChange={x => fazer(mudarCelula(l.id, e.id, x.target.checked || undefined))} />}
              <button type="button" onClick={() => poe(l.id)} className="min-h-11 min-w-0 flex-1 text-left">
                <span className="block wrap-anywhere">{m.titulo(id, i) || 'Sem nome'}</span>
                <span className="block text-[14.5px] text-ink2">{mais.map(c => { const s = mostrar(m.valor(id, i, c.id), c); return c.tipo === 'escolha' ? s : s && (/^min(utos)?$/i.test(c.nome) ? `${s} min` : `${c.nome} ${s}`) }).filter(Boolean).join(', ')}</span>
              </button>
              {e?.tipo === 'escolha' && (
                <select
                  aria-label={`${e.nome} de ${m.titulo(id, i)}`}
                  value={typeof v === 'string' ? v : ''}
                  onChange={x => fazer(mudarCelula(l.id, e.id, x.target.value || undefined))}
                  className={`min-h-11 max-w-[42%] flex-none rounded-xl px-2.5 text-[15px]! font-semibold ${v ? 'bg-forte text-tinta' : 'bg-suave'}`}
                >
                  <option value="">{e.nome}</option>
                  {e.opcoes?.map(o => (
                    <option key={o.id} value={o.id}>
                      {o.nome}
                    </option>
                  ))}
                </select>
              )}
            </li>
          )
        })}
      </ul>
      {aberta && <Ficha a={a} id={aberta} aoFechar={() => poe(null)} />}
    </Bloco>
  )
}

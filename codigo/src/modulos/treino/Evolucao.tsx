import { useMemo, useState } from 'react'
import { Cabeca } from '../../app/Cabeca'
import { trocar } from '../../app/rota'
import { useHoje } from '../../app/aparelho'
import { dataFalada, diaDaSemana, somaDias } from '../../dados/datas'
import type { Linha } from '../../dados/esquema'
import { Tracado, type PontoG } from '../../ui/graficos'
import { Bloco, Botao, Nada, Rotulo } from '../../ui/ui'
import { useLinhas } from '../nucleo/ganchos'
import { numeroDe, textoDe } from '../nucleo/modulo'
import { Numeros } from '../nucleo/pecas'
import { diaDe, estadoDe, exercicio, kmFalado, medida, sessoes, tempo } from './plano'
import { useSeries } from './usar'

const curta = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`
const segunda = (d: string) => somaDias(d, -((diaDaSemana(d) + 6) % 7))

export function Evolucao({ T }: { T: Linha[] }) {
  const hoje = useHoje()
  const S = useSeries()
  const X = useLinhas('m-exercicios')
  const C = useLinhas('m-corridas')
  const [ex, poeEx] = useState<string | null>(null)
  const [nivel, poeNivel] = useState<string | null>(null)
  const comMarca = useMemo(() => {
    const ids = new Set(S?.map(s => s.ex))
    return (X ?? []).map(exercicio).filter(e => ids.has(e.id))
  }, [S, X])
  if (!S || !X || !C) return <Cabeca titulo="Evolução" />
  const e = comMarca.find(x => x.id === ex) ?? comMarca[0]
  const niveis = e ? [...new Set(S.filter(s => s.ex === e.id).map(s => s.nivel))] : []
  const n = nivel !== null && niveis.includes(nivel) ? nivel : e && niveis.includes(e.nivel) ? e.nivel : niveis.at(-1)
  const P: PontoG[] = e
    ? sessoes(S.filter(s => s.nivel === n), e.id)
        .slice(0, 40)
        .reverse()
        .map(s => ({ k: s.data, nome: dataFalada(s.data), v: Math.max(...s.L.map(x => x.valor)) }))
    : []
  // As doze últimas semanas, com as vazias, para a linha do tempo não mentir
  const semanas = Array.from({ length: 12 }, (_, i) => somaDias(segunda(hoje), -7 * (11 - i)))
  const porSemana = (f: (d: string) => number): PontoG[] => semanas.map(s => ({ k: s, nome: `Semana de ${curta(s)}`, v: f(s) }))
  const feitos = T.filter(l => estadoDe(l) === 'feito')
  const treinos = porSemana(s => feitos.filter(l => segunda(diaDe(l)) === s).length)
  const R = C.map(c => ({ data: textoDe(c.v.data), km: numeroDe(c.v.km) ?? 0, min: numeroDe(c.v.min) ?? 0 })).filter(c => c.data && c.km > 0 && c.min > 0).sort((a, b) => (a.data < b.data ? -1 : 1))
  const melhor = R.length ? Math.min(...R.map(c => c.min / c.km)) : 0
  return (
    <>
      <Cabeca titulo="Evolução" />
      <div className="max-w-3xl">
        <Botao className="mb-6" onClick={() => trocar('treino')}>
          Voltar ao treino
        </Botao>
        {!feitos.length && !comMarca.length ? (
          <Nada>Os gráficos aparecem depois do primeiro treino guardado.</Nada>
        ) : (
          <>
            {e && (
              <Bloco titulo="Exercícios">
                <Rotulo t="Exercício">
                  <select className="campo" value={e.id} onChange={x => (poeEx(x.target.value), poeNivel(null))}>
                    {comMarca.map(x => (
                      <option key={x.id} value={x.id}>
                        {x.nome}
                      </option>
                    ))}
                  </select>
                </Rotulo>
                {niveis.length > 1 && (
                  <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Nível">
                    {niveis.map(x => (
                      <button key={x} type="button" aria-pressed={x === n} onClick={() => poeNivel(x)} className={`min-h-11 rounded-xl px-3.5 font-semibold ${x === n ? 'bg-acento text-sobre' : 'bg-suave hover:bg-forte'}`}>
                        {x || 'Sem nível'}
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-4">
                  <Tracado P={P} forma="linha" titulo={`Melhor série por treino${n ? `, ${n}` : ''}`} fala={v => medida(e, Math.round(v * 10) / 10)} curto={v => String(Math.round(v * 10) / 10).replace('.', ',')} rotulo={p => curta(p.k)} colunas={['Treino', e.seg ? 'Segundos' : 'Repetições']} />
                </div>
              </Bloco>
            )}
            {R.length > 0 && (
              <Bloco titulo="Corrida">
                <Numeros
                  L={[
                    ['No total', kmFalado(R.reduce((s, c) => s + c.km, 0))],
                    ['Mais longa', kmFalado(Math.max(...R.map(c => c.km)))],
                    ['Melhor ritmo', `${tempo(melhor)} por km`],
                  ]}
                />
                <Tracado P={porSemana(s => R.filter(c => segunda(c.data) === s).reduce((n, c) => n + c.km, 0))} forma="barras" titulo="Quilômetros por semana" fala={kmFalado} curto={v => v.toLocaleString('pt-BR')} rotulo={p => curta(p.k)} colunas={['Semana', 'Distância']} />
                {R.length > 1 && (
                  <div className="mt-8">
                    <Tracado P={R.slice(-40).map((c, i) => ({ k: c.data + '#' + i, nome: `${dataFalada(c.data)}, ${kmFalado(c.km)}`, v: c.min / c.km }))} forma="linha" titulo="Ritmo por corrida, em minutos por km (mais baixo é mais rápido)" fala={tempo} rotulo={p => curta(p.k)} colunas={['Corrida', 'Ritmo']} deZero={false} />
                  </div>
                )}
              </Bloco>
            )}
            {feitos.length > 0 && (
              <Bloco titulo="Constância">
                <Tracado P={treinos} forma="barras" titulo="Treinos feitos por semana" fala={v => v.toLocaleString('pt-BR')} rotulo={p => curta(p.k)} colunas={['Semana', 'Treinos']} />
              </Bloco>
            )}
          </>
        )}
      </div>
    </>
  )
}

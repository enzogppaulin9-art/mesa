import { Pause, Play, Plus, Square, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { useTelaAcesa } from '../../app/som'
import { dataFalada, diaDaSemana, diaRelativo, maiuscula, semanaLonga, somaDias } from '../../dados/datas'
import type { Linha } from '../../dados/esquema'
import { excluir, gravar } from '../../dados/gravar'
import { useCaderno } from '../../elo/caderno'
import { plano } from '../../motor/texto'
import { Tracado } from '../../ui/graficos'
import { Bloco, Botao, Dialogo, Nada, Ponto, Rotulo, SoIcone } from '../../ui/ui'
import { useAjuste, useLinhas, useModulo } from '../nucleo/ganchos'
import { novaLinhaDe, numeroDe, poeAjuste, textoDe } from '../nucleo/modulo'
import { Fichas, Numeros, Planilhas } from '../nucleo/pecas'
import { comecar, continuar, falta, horas, mostraFalta, PADRAO_FOCO, parar, pausar, useFoco, useSegundos, type AjusteFoco, type Foco as Relogio } from './relogio'

interface Assunto {
  sobre: string
  mat?: string
  cor?: number
}
/** Matérias do Caderno e os assuntos usados há pouco tempo */
function useAssuntos(L: Linha[] | null): Assunto[] {
  const mats = useCaderno()?.mats
  return useMemo(() => {
    const M: Assunto[] = (mats ?? []).map(m => ({ sobre: m.nome, mat: m.id, cor: m.cor }))
    const R: Assunto[] = []
    for (const l of [...(L ?? [])].reverse()) {
      const s = textoDe(l.v.sobre)
      if (s && R.length < 5 && ![...M, ...R].some(x => plano(x.sobre) === plano(s))) R.push({ sobre: s })
    }
    return [...M, ...R]
  }, [mats, L])
}

export function Foco() {
  const pronto = useModulo('foco')
  const hoje = useHoje()
  const L = useLinhas('m-focos')
  const f = useFoco()
  const aj = useAjuste('foco', PADRAO_FOCO)
  const assuntos = useAssuntos(L)
  const [mao, poeMao] = useState(false)
  if (!pronto || !L || f === undefined || !aj) return <Cabeca titulo="Foco" />
  const seg = somaDias(hoje, -((diaDaSemana(hoje) + 6) % 7))
  const min = (l: Linha) => numeroDe(l.v.min) ?? 0
  const soma = (X: Linha[]) => X.reduce((s, l) => s + min(l), 0)
  const semana = L.filter(l => textoDe(l.v.data) >= seg && textoDe(l.v.data) <= hoje)
  const deHoje = L.filter(l => l.v.data === hoje)
  const G = new Map<string, number>()
  for (const l of semana) G.set(textoDe(l.v.sobre) || 'Sem assunto', (G.get(textoDe(l.v.sobre) || 'Sem assunto') ?? 0) + min(l))
  const quatorze = Array.from({ length: 14 }, (_, i) => somaDias(hoje, i - 13))
  return (
    <>
      <Cabeca titulo="Foco" />
      <div className="max-w-3xl">
        {f ? <Andando f={f} /> : <Preparar aj={aj} assuntos={assuntos} />}
        <Numeros
          L={[
            ['Hoje', horas(soma(deHoje))],
            ['Esta semana', horas(soma(semana))],
          ]}
        />
        {G.size > 0 && (
          <div className="vidro mb-4 p-4">
            <Tracado P={[...G].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, nome: k, v }))} forma="deitado" titulo="Esta semana, por assunto" fala={horas} colunas={['Assunto', 'Tempo']} />
          </div>
        )}
        {L.length > 0 && (
          <div className="vidro mb-4 p-4">
            <Tracado P={quatorze.map(d => ({ k: d, nome: dataFalada(d), v: soma(L.filter(l => l.v.data === d)) }))} forma="barras" titulo="Minutos por dia, últimas duas semanas" fala={horas} curto={v => String(v)} rotulo={p => `${semanaLonga(p.k).slice(0, 3)} ${p.k.slice(8)}`} colunas={['Dia', 'Tempo']} />
          </div>
        )}
        <Bloco
          titulo="Registros"
          acao={
            <Botao onClick={() => poeMao(true)}>
              <Plus size={18} aria-hidden /> À mão
            </Botao>
          }
        >
          {L.length ? (
            <ul>
              {[...L]
                .sort((a, b) => (textoDe(a.v.data) + textoDe(a.v.hora) < textoDe(b.v.data) + textoDe(b.v.hora) ? 1 : -1))
                .slice(0, 8)
                .map(l => (
                  <li key={l.id} className="flex min-h-12 items-center gap-3 border-b border-linha py-1 last:border-0">
                    <span className="min-w-0 flex-1 wrap-anywhere">
                      {textoDe(l.v.sobre) || 'Sem assunto'}
                      <span className="block text-[14.5px] text-ink2">{[maiuscula(diaRelativo(textoDe(l.v.data), hoje)), textoDe(l.v.hora)].filter(Boolean).join(', ')}</span>
                    </span>
                    <span className="tabular-nums">{horas(min(l))}</span>
                    <SoIcone rotulo={`Excluir ${textoDe(l.v.sobre) || 'registro'}, ${min(l)} min`} onClick={() => fazer(excluir('linhas', l.id), 'Foi para a lixeira.')}>
                      <Trash2 size={19} aria-hidden />
                    </SoIcone>
                  </li>
                ))}
            </ul>
          ) : (
            <Nada>Cada foco terminado aparece aqui, com o assunto e os minutos.</Nada>
          )}
        </Bloco>
        <Planilhas m="foco" />
      </div>
      {mao && <Manual assuntos={assuntos} hoje={hoje} aoFechar={() => poeMao(false)} />}
    </>
  )
}

function Andando({ f }: { f: Relogio }) {
  useSegundos(!f.desde)
  useTelaAcesa(!f.desde)
  const resta = falta(f)
  return (
    <section data-ocupado className={`mb-4 rounded-3xl px-5 py-8 text-center ${f.fase === 'foco' ? 'vidro' : 'bg-marca'}`}>
      <h2 className="text-xl font-bold wrap-anywhere">{f.fase === 'pausa' ? 'Descanso' : f.sobre || 'Foco'}</h2>
      <p role="timer" className="my-2 font-tit text-[clamp(72px,24vw,132px)] leading-none font-extrabold tabular-nums">
        {mostraFalta(resta)}
      </p>
      <div className="mx-auto mb-6 h-2 max-w-sm overflow-hidden rounded-full bg-forte">
        <div className="h-full rounded-full bg-acento" style={{ width: `${Math.min(100, 100 - (resta / (f.min * 6e4)) * 100)}%` }} />
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        {f.desde ? (
          <Botao jeito="cheio" className="min-h-14! px-6" onClick={() => continuar()}>
            <Play size={20} aria-hidden /> Continuar
          </Botao>
        ) : (
          f.fase === 'foco' && (
            <Botao className="min-h-14! px-6" onClick={() => pausar()}>
              <Pause size={20} aria-hidden /> Pausar
            </Botao>
          )
        )}
        <Botao className="min-h-14! px-6" onClick={() => parar()}>
          <Square size={20} aria-hidden /> {f.fase === 'pausa' ? 'Pular descanso' : 'Terminar'}
        </Botao>
      </div>
      <p className="mt-5 text-ink2">{f.desde ? 'Parado.' : 'O aviso toca com a Mesa aberta. Se ela fechar, o tempo conta do mesmo jeito.'}</p>
    </section>
  )
}

function Preparar({ aj, assuntos }: { aj: AjusteFoco; assuntos: Assunto[] }) {
  const [a, poeA] = useState<Assunto>({ sobre: aj.sobre ?? '', mat: aj.mat })
  const [min, poeMin] = useState(String(aj.min))
  const [desc, poeDesc] = useState(String(aj.desc))
  const conhecido = assuntos.some(x => x.sobre === a.sobre)
  const [outro, poeOutro] = useState(!!a.sobre && !conhecido && !a.mat)
  const vai = () => {
    const s = a.sobre.trim().slice(0, 200)
    // Digitou o nome de uma matéria: conta como ela
    const m = a.mat ? a : assuntos.find(x => x.mat && plano(x.sobre) === plano(s))
    const v = { sobre: s, mat: m?.mat, min: +min, desc: +desc }
    poeAjuste('foco', v).catch(console.error)
    comecar({ fase: 'foco', min: +min, sobre: s, mat: v.mat })
  }
  const marca = (sim: boolean) => `inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl px-3.5 text-left font-semibold wrap-anywhere ${sim ? 'bg-acento text-sobre' : 'bg-suave hover:bg-forte'}`
  return (
    <section className="vidro mb-4 grid gap-5 p-4">
      <fieldset>
        <legend className="mb-1 text-[15px] font-semibold">Em quê</legend>
        <div className="flex flex-wrap gap-1.5">
          {assuntos.map(x => {
            const sim = !outro && x.sobre === a.sobre
            return (
              <button key={x.sobre} type="button" aria-pressed={sim} onClick={() => (poeOutro(false), poeA(sim ? { sobre: '' } : x))} className={marca(sim)}>
                {x.cor !== undefined && !sim && <Ponto cor={x.cor} />}
                {x.sobre}
              </button>
            )
          })}
          <button type="button" aria-pressed={outro} onClick={() => (poeOutro(!outro), poeA({ sobre: '' }))} className={marca(outro)}>
            Outro
          </button>
        </div>
        {outro && <input autoFocus aria-label="Outro assunto" className="campo mt-2" maxLength={200} value={a.sobre} onChange={e => poeA({ sobre: e.target.value })} />}
      </fieldset>
      <Fichas obriga rotulo="Minutos de foco" valor={min} opcoes={[...new Set(['15', '25', '45', '50', '90', min])].sort((x, y) => +x - +y).map(x => ({ id: x, nome: x }))} muda={x => poeMin(x!)} />
      <Fichas obriga rotulo="Minutos de descanso" valor={desc} opcoes={[...new Set(['5', '10', '15', desc])].sort((x, y) => +x - +y).map(x => ({ id: x, nome: x }))} muda={x => poeDesc(x!)} />
      <Botao jeito="cheio" className="min-h-14! text-lg sm:justify-self-start sm:px-8" onClick={vai}>
        <Play size={20} aria-hidden /> Começar {min} min
      </Botao>
    </section>
  )
}

function Manual({ assuntos, hoje, aoFechar }: { assuntos: Assunto[]; hoje: string; aoFechar: () => void }) {
  const [sobre, poeSobre] = useState('')
  const [min, poeMin] = useState('')
  const [data, poeData] = useState(hoje)
  const n = Math.round(Number(min))
  return (
    <Dialogo titulo="Lançar foco à mão" aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (!(n > 0 && n < 1440)) return
          if (await fazer(gravar([novaLinhaDe('m-focos', { data: data || hoje, min: n, sobre: sobre.trim() || undefined, mat: assuntos.find(x => plano(x.sobre) === plano(sobre.trim()))?.mat })]), `${horas(n)} de foco guardados.`)) aoFechar()
        }}
      >
        <Rotulo t="Em quê">
          <input data-foco className="campo" list="assuntos" maxLength={200} value={sobre} onChange={e => poeSobre(e.target.value)} />
          <datalist id="assuntos">
            {assuntos.map(x => (
              <option key={x.sobre} value={x.sobre} />
            ))}
          </datalist>
        </Rotulo>
        <div className="grid grid-cols-2 gap-3">
          <Rotulo t="Minutos">
            <input className="campo" inputMode="numeric" value={min} onChange={e => poeMin(e.target.value.replace(/\D/g, ''))} />
          </Rotulo>
          <Rotulo t="Dia">
            <input type="date" className="campo" max={hoje} value={data} onChange={e => poeData(e.target.value)} />
          </Rotulo>
        </div>
        <footer className="flex justify-end">
          <Botao type="submit" jeito="cheio" disabled={!(n > 0 && n < 1440)}>
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

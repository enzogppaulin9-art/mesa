import { useMemo, useState } from 'react'
import { useHoje } from '../../app/aparelho'
import { fazer } from '../../app/avisos'
import { diaRelativo } from '../../dados/datas'
import type { Linha } from '../../dados/esquema'
import { excluir, gravar, type Mudanca } from '../../dados/gravar'
import { lerNumero } from '../../motor/formula'
import { Botao, Dialogo, Rotulo } from '../../ui/ui'
import { useLinhas } from '../nucleo/ganchos'
import { celulas, numeroDe, textoDe } from '../nucleo/modulo'
import { Esforco } from '../nucleo/pecas'
import { doDia, estadoDe, gravaCorrida, minutosDe, tempo, tipoDe } from './plano'

/** Registrar ou corrigir uma corrida. O ritmo sai sozinho da distância e do tempo */
export function Corrida({ l, dia, inicio, aoFechar }: { l?: Linha; dia: string; inicio?: { km?: number; min?: number }; aoFechar: () => void }) {
  const C = useLinhas('m-corridas')
  if (!C) return null
  return <Formulario l={l} dia={dia} inicio={inicio} C={C} aoFechar={aoFechar} />
}
function Formulario({ l, dia, inicio, C, aoFechar }: { l?: Linha; dia: string; inicio?: { km?: number; min?: number }; C: Linha[]; aoFechar: () => void }) {
  const hoje = useHoje()
  const T = useLinhas('m-treinos')
  const ja = l && C.find(c => c.id === 'co-' + l.id)
  const num = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','))
  const [data, poeData] = useState(textoDe(ja?.v.data) || (l && textoDe(l.v.data) <= hoje && textoDe(l.v.data)) || dia)
  const [km, poeKm] = useState(num(numeroDe(ja?.v.km) ?? inicio?.km))
  const m0 = numeroDe(ja?.v.min) ?? inicio?.min
  const [min, poeMin] = useState(m0 === undefined ? '' : tempo(m0))
  const [esforco, poeEsforco] = useState(numeroDe(ja?.v.esforco))
  const [rota, poeRota] = useState(textoDe(ja?.v.rota))
  const [notas, poeNotas] = useState(textoDe(ja?.v.notas))
  const [erro, poeErro] = useState('')
  const K = lerNumero(km)
  const M = minutosDe(min)
  const rotas = useMemo(() => [...new Set(C.map(c => textoDe(c.v.rota)).filter(Boolean))].slice(0, 30), [C])
  const salva = async () => {
    if (!K || K <= 0 || K > 500) return poeErro('Escreva a distância em quilômetros, como 5 ou 5,2.')
    if (!M) return poeErro('Escreva o tempo, como 27:30.')
    // Sem um treino escolhido, a corrida completa a que estava planejada para o dia
    const treino = l ?? (T && doDia(T, data).find(x => tipoDe(x) === 'corrida' && estadoDe(x) === 'planejado'))
    const g = gravaCorrida({ data, km: K, min: M, esforco, rota: rota.trim(), notas: notas.trim() }, treino || undefined)
    if (await fazer(gravar(g.M), `Corrida guardada: ${tempo(M / K)} por km.`)) aoFechar()
  }
  const apaga = () => {
    aoFechar()
    const planejada = /^tr-\d{4}-\d\d-\d\d-corrida$/.test(l!.id)
    const M: Mudanca[] = [{ tabela: 'linhas', id: ja!.id, campos: { lixo: Date.now() } }]
    fazer(planejada ? gravar([...M, celulas(l!.id, { estado: 'planejado', min: undefined, esforco: undefined, notas: undefined })]) : excluir('linhas', ja!.id, l!.id), 'Corrida excluída.')
  }
  return (
    <Dialogo titulo="Corrida" aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={e => {
          e.preventDefault()
          salva()
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Rotulo t="Distância (km)">
            <input data-foco={ja ? undefined : ''} className="campo text-xl! font-semibold tabular-nums" inputMode="decimal" placeholder="5,2" value={km} onChange={e => (poeKm(e.target.value), poeErro(''))} />
          </Rotulo>
          <Rotulo t="Tempo">
            <input className="campo text-xl! font-semibold tabular-nums" inputMode="text" placeholder="27:30" value={min} onChange={e => (poeMin(e.target.value), poeErro(''))} />
          </Rotulo>
        </div>
        <p role="status" className={erro ? 'text-alerta' : ''}>
          {erro || (K && M ? <>Ritmo: <b className="text-lg tabular-nums">{tempo(M / K)}</b> por km</> : 'O ritmo aparece aqui.')}
        </p>
        <Esforco valor={esforco} muda={poeEsforco} />
        <Rotulo t="Dia">
          <input type="date" className="campo" max={hoje} required value={data} onChange={e => poeData(e.target.value)} />
        </Rotulo>
        <Rotulo t="Rota">
          <input className="campo" list="rotas" maxLength={200} value={rota} onChange={e => poeRota(e.target.value)} />
          <datalist id="rotas">
            {rotas.map(r => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Rotulo>
        <Rotulo t="Observações">
          <textarea className="campo" rows={2} maxLength={5000} value={notas} onChange={e => poeNotas(e.target.value)} />
        </Rotulo>
        <footer className="flex items-center justify-between gap-3">
          {ja && l ? (
            <Botao jeito="risco" onClick={apaga}>
              Excluir
            </Botao>
          ) : (
            <span className="text-ink2">{diaRelativo(data, hoje)}</span>
          )}
          <Botao type="submit" jeito="cheio">
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

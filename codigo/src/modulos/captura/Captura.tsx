import { useMemo, useState } from 'react'
import { fazer } from '../../app/avisos'
import { useHoje } from '../../app/aparelho'
import { ir } from '../../app/rota'
import { diaRelativo, hojeISO, horaFalada } from '../../dados/datas'
import { centavosDe } from '../../dados/dinheiro'
import { criar, gravar } from '../../dados/gravar'
import { useCaderno } from '../../elo/caderno'
import { entende, type Palpite, type TipoCaptura } from '../../motor/entende'
import { repeteFalado } from '../../motor/repete'
import { Botao, Dialogo, Escolha, Rotulo } from '../../ui/ui'
import { FORMA_ID } from '../dinheiro/contas'
import { Destino, lancar, useDestino } from '../dinheiro/Destino'
import { doDia, estadoDe, gravaCorrida, kmFalado, tempo, tipoDe } from '../treino/plano'
import { garantir, linhasDe } from '../nucleo/modulo'
import { CamposTarefa } from '../tarefas/Editar'

const TIPOS: [TipoCaptura, string][] = [
  ['tarefa', 'Tarefa'],
  ['despesa', 'Gasto'],
  ['nota', 'Nota'],
  ['ideia', 'Ideia'],
]

/** Guarda um palpite no lugar certo e diz onde ficou */
export function guardar(p: Palpite, texto: string, no: { planilha?: string; categoria?: string; forma?: string } = {}) {
  if (p.tipo === 'tarefa') {
    const { titulo, vence, mat } = p
    // Hora e repetição só valem com um dia
    const hora = vence && p.hora
    const repete = vence ? p.repete : undefined
    const quando = repete ? `, ${repeteFalado(repete)}` : vence ? ` para ${diaRelativo(vence, hojeDe(p))}${hora ? `, às ${horaFalada(hora)}` : ''}` : ''
    return fazer(criar('tarefas', { titulo: titulo.slice(0, 300), vence, hora, repete, mat, estado: 'aberta' }), `Tarefa guardada${quando}.`)
  }
  if (p.tipo === 'corrida')
    return fazer(
      garantir('treino').then(async () => {
        const dia = p.dia ?? hojeDe(p)
        const treino = doDia(await linhasDe('m-treinos'), dia).find(l => tipoDe(l) === 'corrida' && estadoDe(l) === 'planejado')
        return gravar(gravaCorrida({ data: dia, km: p.km!, min: p.min! }, treino).M)
      }),
      `Corrida guardada: ${tempo(p.min! / p.km!)} por km.`,
    )
  if (p.tipo === 'despesa') return lancar({ dia: p.dia ?? hojeISO(), descricao: p.titulo, centavos: p.centavos ?? 0, entra: !!p.recebido, categoria: no.categoria, forma: no.forma ?? p.forma }, no.planilha)
  return fazer(criar('entrada', { tipo: p.tipo, texto: texto.trim().replace(/^(nota|ideia)\s*:\s*/i, '') || p.titulo }), p.tipo === 'ideia' ? 'Ideia guardada na Entrada.' : 'Nota guardada na Entrada.')
}
let ultimoHoje = ''
const hojeDe = (_: Palpite) => ultimoHoje

export function Captura({ inicial = '', aoFechar }: { inicial?: string; aoFechar: () => void }) {
  const hoje = useHoje()
  ultimoHoje = hoje
  const mats = useCaderno()?.mats
  const [texto, poeTexto] = useState(inicial)
  const [tipo, poeTipo] = useState<TipoCaptura | null>(null)
  const correu = useMemo(() => entende(texto).tipo === 'corrida', [texto])
  // O que a pessoa mexeu à mão vale mais que o palpite
  const [mao, poeMao] = useState<Partial<Palpite>>({})
  const [valor, poeValor] = useState<string | null>(null)
  const [ajusta, poeAjusta] = useState(false)
  const d = useDestino()
  const [cat, poeCat] = useState<string | null>(null)
  const [fm, poeFm] = useState<string | null>(null)
  // Cada planilha tem as categorias e as formas dela
  const troca = (id: string) => (d.troca(id), poeCat(null), poeFm(null))

  const p = useMemo(() => {
    const livre = entende(texto, new Date(), mats)
    // Ao trocar o tipo, a frase é lida de novo como se já dissesse o que é
    const q = tipo && tipo !== livre.tipo ? entende(`${tipo}: ${texto.replace(/^(tarefa|nota|ideia|despesa)\s*:\s*/i, '')}`, new Date(), mats) : livre
    return { ...q, ...mao } as Palpite
  }, [texto, tipo, mao, mats, hoje])
  const centavos = valor === null ? p.centavos : (centavosDe(valor) ?? undefined)
  const categoria = cat === null ? d.palpiteCategoria(p.titulo) : cat || undefined
  const forma = fm === null ? (d.b ? d.palpiteForma(p.forma) : p.forma && FORMA_ID[p.forma]) : fm
  const falta = !texto.trim() || (p.tipo === 'despesa' && !centavos) || (p.tipo === 'corrida' && !(p.km && p.min))
  const salva = async () => {
    if (falta) return
    if (await guardar({ ...p, centavos }, texto, { planilha: d.pedida, categoria, forma })) aoFechar()
  }
  const lido = [p.vence && diaRelativo(p.vence, hoje), p.vence && p.hora && horaFalada(p.hora), p.vence && p.repete && repeteFalado(p.repete), mats?.find(m => m.id === p.mat)?.nome].filter(Boolean)

  return (
    <Dialogo titulo="Capturar" aoFechar={aoFechar} alto>
      <form
        className="grid gap-4"
        onSubmit={e => {
          e.preventDefault()
          salva()
        }}
      >
        <textarea
          data-foco
          aria-label="O que você quer guardar"
          className="campo text-lg!"
          rows={2}
          maxLength={20000}
          placeholder="Comprar corda sexta 18h, almoço 32,50 pix, uma ideia…"
          value={texto}
          onChange={e => poeTexto(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && (p.tipo === 'tarefa' || p.tipo === 'despesa' || p.tipo === 'corrida' || e.ctrlKey || e.metaKey)) {
              e.preventDefault()
              salva()
            }
          }}
        />
        <Escolha rotulo="Tipo" valor={p.tipo} opcoes={correu ? [['corrida', 'Corrida'], ...TIPOS.slice(0, 3)] : TIPOS} muda={t => poeTipo(t)} />
        {p.tipo === 'tarefa' && texto.trim() && (
          <div>
            <p className="font-semibold wrap-anywhere">{p.titulo}</p>
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
              <span className="text-ink2">{lido.length ? lido.join(', ') : 'Sem dia'}</span>
              <Botao jeito="texto" aria-expanded={ajusta} onClick={() => poeAjusta(a => !a)}>
                {ajusta ? 'Fechar ajustes' : 'Ajustar dia e hora'}
              </Botao>
            </div>
            {ajusta && (
              <div className="mt-2">
                <CamposTarefa v={{ vence: p.vence, hora: p.hora, repete: p.repete, mat: p.mat }} muda={m => poeMao(a => ({ ...a, ...m }))} hoje={hoje} />
              </div>
            )}
          </div>
        )}
        {p.tipo === 'corrida' && (
          <p>
            <b className="font-semibold">{kmFalado(p.km!)}</b>
            {p.min ? <> em {tempo(p.min)}, {tempo(p.min / p.km!)} por km, {diaRelativo(p.dia ?? hoje, hoje)}.</> : '. Falta o tempo: escreva, por exemplo, “em 27:30”.'}
          </p>
        )}
        {p.tipo === 'despesa' && (
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Rotulo t="Valor (R$)">
                <input
                  className="campo"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={valor ?? (p.centavos ? (p.centavos / 100).toFixed(2).replace('.', ',') : '')}
                  onChange={e => poeValor(e.target.value)}
                />
              </Rotulo>
              <Rotulo t="Dia">
                <input type="date" className="campo" value={p.dia ?? hoje} onChange={e => poeMao(a => ({ ...a, dia: e.target.value || hoje }))} />
              </Rotulo>
            </div>
            <Escolha
              rotulo="Entrou ou saiu"
              valor={p.recebido ? 'entrou' : 'saiu'}
              opcoes={[
                ['saiu', 'Gastei'],
                ['entrou', 'Recebi'],
              ]}
              muda={v => poeMao(a => ({ ...a, recebido: v === 'entrou' || undefined }))}
            />
            <Destino d={{ ...d, troca }} x={{ dia: p.dia ?? hoje, descricao: p.titulo, centavos: centavos ?? 0, entra: !!p.recebido, categoria, forma }} />
            {(d.categorias.length > 0 || d.formas.length > 0) && (
              <div className="grid grid-cols-2 gap-3">
                {d.categorias.length > 0 && (
                  <Rotulo t="Categoria">
                    <select className="campo" value={categoria ?? ''} onChange={e => poeCat(e.target.value)}>
                      <option value="">Sem categoria</option>
                      {d.categorias.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </Rotulo>
                )}
                {d.formas.length > 0 && (
                  <Rotulo t="Forma">
                    <select className="campo" value={forma ?? ''} onChange={e => poeFm(e.target.value)}>
                      <option value="">Não informar</option>
                      {d.formas.map(f => (
                        <option key={f.id} value={f.id}>
                          {f.nome}
                        </option>
                      ))}
                    </select>
                  </Rotulo>
                )}
              </div>
            )}
          </div>
        )}
        <footer className="flex items-center justify-between gap-3">
          <Botao
            jeito="texto"
            onClick={() => {
              aoFechar()
              ir('entrada')
            }}
          >
            Ver a Entrada
          </Botao>
          <Botao type="submit" jeito="cheio" disabled={falta}>
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

import { Check, Hash, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ir } from '../../app/rota'
import { dataCurta, diaRelativo, maiuscula, type Dia } from '../../dados/datas'
import { gravar } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { Botao, Dialogo, Ponto, Rotulo } from '../../ui/ui'
import { SUGESTOES, trecho, type Bloco, type Reflexao, type Topico, type Tudo } from './contas'
import { excluirBloco, guardarSolto, novoTopico } from './usar'

export const Etiqueta = ({ t }: { t: Topico }) => (
  <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-suave px-2.5 py-0.5 text-[14px] font-medium">
    <Ponto cor={t.cor} />
    <span className="min-w-0 truncate">{t.nome}</span>
  </span>
)
const ficha = (sim: boolean) => `inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border px-3.5 text-left font-semibold wrap-anywhere ${sim ? 'border-transparent bg-acento text-sobre' : 'leve hover:bg-forte'}`

/** Um ou mais tópicos, com lugar para criar outro ali mesmo */
export function EscolherTopicos({ T, sim, muda }: { T: Topico[]; sim: string[]; muda: (L: string[]) => void }) {
  const [q, poeQ] = useState('')
  const cria = async (nome: string) => {
    const id = await novoTopico(nome, T)
    if (!id) return
    poeQ('')
    if (!sim.includes(id)) muda([...sim, id])
  }
  const faltam = SUGESTOES.filter(s => !T.some(t => t.nome.toLowerCase() === s.toLowerCase()))
  return (
    <div className="grid gap-3">
      {T.length > 0 && (
        <div role="group" aria-label="Tópicos" className="flex flex-wrap gap-1.5">
          {T.map(t => {
            const tem = sim.includes(t.id)
            return (
              <button key={t.id} type="button" aria-pressed={tem} onClick={() => muda(tem ? sim.filter(x => x !== t.id) : [...sim, t.id])} className={ficha(tem)}>
                {tem ? <Check size={16} strokeWidth={3} aria-hidden /> : <Ponto cor={t.cor} />}
                {t.nome}
              </button>
            )
          })}
        </div>
      )}
      <div className="flex gap-2">
        <input className="campo" aria-label="Novo tópico" placeholder={T.length ? 'Outro tópico' : 'Nome do tópico'} maxLength={60} value={q} onChange={e => poeQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && (e.preventDefault(), cria(q))} />
        <Botao disabled={!q.trim()} onClick={() => cria(q)}>
          Criar
        </Botao>
      </div>
      {T.length < 4 && (
        <div role="group" aria-label="Sugestões de tópicos" className="flex flex-wrap gap-1.5">
          {faltam.map(s => (
            <button key={s} type="button" onClick={() => cria(s)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-dashed border-ink2/60 px-3 text-[15px] hover:bg-suave">
              <Plus size={15} aria-hidden /> {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export type Solto = { b?: Bloco; topicos?: string[]; levar?: boolean }
/** Recordação ou assunto para a sessão. Fechar guarda: o que foi escrito não se perde por um toque fora */
export function EditarSolto({ s, x, hoje, aoFechar }: { s: Solto; x: Tudo; hoje: Dia; aoFechar: () => void }) {
  const b = s.b
  const [v, poe] = useState({ texto: b?.texto ?? '', nome: b?.nome ?? '', quando: b?.quando ?? '', topicos: b?.topicos ?? s.topicos ?? [], levar: b?.levar ?? !!s.levar })
  const r = useRef({ id: b?.id ?? novoId(), novo: !b, ja: JSON.stringify(v), v, some: false })
  r.current.v = v
  const guarda = async () => {
    const c = r.current
    const agora = JSON.stringify(c.v)
    if (c.some || agora === c.ja || (c.novo && !c.v.texto.trim() && !c.v.nome.trim())) return
    const novo = c.novo
    c.ja = agora
    c.novo = false
    const { texto, nome, quando, topicos, levar } = c.v
    if (!(await guardarSolto(c.id, novo, { texto: texto || undefined, nome: nome.trim() || undefined, quando: quando.trim() || undefined, topico: topicos.length ? topicos : undefined, levar: levar || undefined, ...(!levar && { falado: undefined }) }, hoje))) (c.ja = ''), (c.novo = novo)
  }
  useEffect(() => {
    const some = () => document.hidden && void guarda()
    document.addEventListener('visibilitychange', some)
    return () => {
      document.removeEventListener('visibilitychange', some)
      void guarda()
    }
  }, [])
  const muda = (m: Partial<typeof v>) => poe(a => ({ ...a, ...m }))
  return (
    <Dialogo titulo={s.levar || b?.levar ? 'Levar para a sessão' : 'Recordação'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={e => {
          e.preventDefault()
          e.currentTarget.closest('dialog')!.close()
        }}
      >
        <textarea data-foco className="campo min-h-32 resize-none field-sizing-content py-2.5!" aria-label="Texto" placeholder={s.levar ? 'O que você quer conversar' : 'Escreva como você lembra'} maxLength={50000} value={v.texto} onChange={e => muda({ texto: e.target.value })} />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
          <Rotulo t="Título (se quiser)">
            <input className="campo" maxLength={120} value={v.nome} onChange={e => muda({ nome: e.target.value })} />
          </Rotulo>
          <Rotulo t="Quando foi">
            <input className="campo" maxLength={80} placeholder="aos 8 anos, 2015, ontem" value={v.quando} onChange={e => muda({ quando: e.target.value })} />
          </Rotulo>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-[15px] font-semibold">Tópicos</legend>
          <EscolherTopicos T={x.T} sim={v.topicos} muda={topicos => muda({ topicos })} />
        </fieldset>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="size-6 flex-none accent-(--acento)" checked={v.levar} onChange={e => muda({ levar: e.target.checked })} />
          Levar para a próxima sessão
        </label>
        <footer className="flex flex-wrap justify-between gap-2">
          {b ? (
            <Botao
              jeito="risco"
              onClick={e => {
                r.current.some = true
                e.currentTarget.closest('dialog')!.close()
                excluirBloco(b)
              }}
            >
              <Trash2 size={18} aria-hidden /> Excluir
            </Botao>
          ) : (
            <span />
          )}
          <Botao type="submit" jeito="cheio">
            Pronto
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

const deOnde = (b: Bloco, r: Reflexao | undefined, hoje: Dia) => {
  const d = r?.data || b.data
  const dia = d ? (d === hoje ? 'hoje' : diaRelativo(d, hoje) || dataCurta(d)) : ''
  return r ? `${r.sessao ? 'Da sessão' : 'Da reflexão'}${dia ? ` de ${dia}` : ''}` : b.quando || (dia ? `Escrito ${/\d/.test(dia) ? 'em ' : ''}${dia}` : '')
}
/** Um pedaço do que foi escrito, fora da reflexão dele. O toque abre onde ele mora */
export function Pedaco({ b, x, hoje, abre, sem, antes }: { b: Bloco; x: Tudo; hoje: Dia; abre: (b: Bloco) => void; sem?: string; antes?: ReactNode }) {
  const r = b.reflexao ? x.R.find(r => r.id === b.reflexao) : undefined
  const T = x.T.filter(t => b.topicos.includes(t.id) && t.id !== sem)
  return (
    <li className="flex items-start gap-1 border-b border-linha py-1.5 last:border-0">
      {antes}
      <button type="button" onClick={() => (r ? ir('psicologa/r-' + r.id) : abre(b))} className="min-h-11 min-w-0 flex-1 rounded-xl py-1 text-left">
        <span className="block text-[14.5px] text-ink2">{maiuscula(deOnde(b, r, hoje))}</span>
        {b.nome && <span className="block font-semibold wrap-anywhere">{b.nome}</span>}
        {b.texto.trim() && <span className="line-clamp-5 whitespace-pre-line wrap-anywhere">{b.texto.trim()}</span>}
        {T.length > 0 && (
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {T.map(t => (
              <Etiqueta key={t.id} t={t} />
            ))}
          </span>
        )}
      </button>
    </li>
  )
}

export function Cartao({ r, x, hoje }: { r: Reflexao; x: Tudo; hoje: Dia }) {
  const T = x.T.filter(t => r.B.some(b => b.topicos.includes(t.id)))
  const C = r.B.filter(b => b.texto.trim())
  const nome = r.nome.trim()
  const texto = C.map(b => b.texto).join(' ')
  const n = C.length
  return (
    <li>
      <a href={'#/psicologa/r-' + r.id} className="vidro mb-3 block px-4 py-3 hover:brightness-105">
        <span className="flex items-baseline justify-between gap-3 text-[14.5px] text-ink2">
          <span>{[maiuscula(r.data === hoje ? 'hoje' : diaRelativo(r.data, hoje)), r.hora && r.sessao && r.data >= hoje && r.hora.replace(':', 'h')].filter(Boolean).join(', ')}</span>
          <span className="flex-none">{[r.sessao && 'Sessão', n > 1 && `${n} blocos`].filter(Boolean).join(', ')}</span>
        </span>
        {nome && <span className="mt-0.5 block text-lg font-semibold wrap-anywhere">{nome}</span>}
        <span className={`line-clamp-3 wrap-anywhere ${nome ? 'text-ink2' : 'mt-0.5'}`}>{texto ? trecho(texto, 220) : r.sessao && r.data >= hoje ? 'Marcada' : 'Sem texto ainda'}</span>
        {T.length > 0 && (
          <span className="mt-2 flex flex-wrap gap-1.5">
            {T.map(t => (
              <Etiqueta key={t.id} t={t} />
            ))}
          </span>
        )}
      </a>
    </li>
  )
}
export const SemTopico = () => <Hash size={16} aria-hidden className="flex-none text-ink2" />
export const poeTopicos = (b: Bloco, L: string[]) => gravar([{ tabela: 'linhas', id: b.id, campos: { v: { topico: L.length ? L : undefined } } }])

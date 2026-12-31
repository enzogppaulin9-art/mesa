import { Check, ExternalLink, Plus, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { aviso, fazer } from '../../app/avisos'
import type { Base, Coluna, Linha, Valor } from '../../dados/esquema'
import { useMotor } from '../../dados/useMotor'
import { colTitulo, Erro, lerCelula, mostrar, paraEditar, texto, type Motor } from '../../motor/base'
import { plano } from '../../motor/texto'
import { Botao, Dialogo, Lista, Nada } from '../../ui/ui'
import { comOpcao, mudarCelula, mudarColunas, novaLinha } from './acoes'

export const calculada = (c: Coluna) => c.tipo === 'formula' || c.tipo === 'resumo'
export const Etiqueta = ({ nome, cor }: { nome: string; cor: number }) => (
  <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-suave px-2 py-0.5 text-[15px]">
    <i aria-hidden className="size-2.5 flex-none rounded-[4px]" style={{ background: `var(--m${cor})` }} />
    <span className="truncate">{nome}</span>
  </span>
)
/** Só abre endereços comuns: nada de javascript: vindo de planilha importada */
export const linkSeguro = (s: string): string | null => {
  const t = s.trim()
  if (/^(https?:\/\/|mailto:|tel:)/i.test(t)) return t
  return /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(t) ? 'https://' + t : null
}

/** O valor de uma célula, só para ver */
export function Mostra({ m, b, i, c, inteiro }: { m: Motor; b: string; i: number; c: Coluna; inteiro?: boolean }) {
  const p = m.P.get(b)!
  const x = p.linhas[i]?.v[c.id]
  if (c.tipo === 'caixa')
    return (
      <span className={`inline-grid size-5 place-items-center rounded-md border-2 ${x === true ? 'border-acento bg-acento text-sobre' : 'border-ink2'}`}>
        {x === true && <Check size={14} strokeWidth={3.5} aria-hidden />}
        <span className="sr-only">{x === true ? 'marcada' : 'desmarcada'}</span>
      </span>
    )
  if (c.tipo === 'escolha' || c.tipo === 'varias') {
    const O = (Array.isArray(x) ? x : [x]).flatMap(id => c.opcoes?.find(o => o.id === id) ?? [])
    return O.length ? <span className={`flex min-w-0 gap-1 ${inteiro ? 'flex-wrap' : 'overflow-hidden'}`}>{O.map(o => <Etiqueta key={o.id} {...o} />)}</span> : null
  }
  if (c.tipo === 'relacao') {
    const L = m.ligadas(b, i, c)
    return L.length ? <span className={`flex min-w-0 gap-1 ${inteiro ? 'flex-wrap' : 'overflow-hidden'}`}>{L.map(k => <span key={k} className="max-w-full truncate rounded-lg bg-suave px-2 py-0.5 text-[15px]">{m.titulo(c.rel!, k) || 'Sem nome'}</span>)}</span> : null
  }
  const v = m.valor(b, i, c.id)
  if (v instanceof Erro)
    return (
      <span title={v.msg} className={`flex min-w-0 items-center gap-1 text-alerta ${inteiro ? '' : 'text-[14px]'}`}>
        <TriangleAlert size={15} aria-hidden className="flex-none" />
        <span className={inteiro ? '' : 'truncate'}>{v.msg}</span>
      </span>
    )
  const s = mostrar(v, c)
  if (c.tipo === 'link' && s) {
    const u = linkSeguro(s)
    if (u)
      return (
        <a href={u} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} className="inline-flex min-w-0 max-w-full items-center gap-1 text-tinta underline underline-offset-3">
          <span className="truncate">{s.replace(/^https?:\/\/(www\.)?/, '')}</span>
          <ExternalLink size={14} aria-hidden className="flex-none" />
        </a>
      )
  }
  return <span className={inteiro ? 'whitespace-pre-wrap wrap-anywhere' : 'truncate'}>{s}</span>
}

/** Escolher uma ou várias opções; o que não existe pode ser criado ali mesmo */
export function Opcoes({ b, c, linha, aoFechar }: { b: Base; c: Coluna; linha: Linha; aoFechar: () => void }) {
  const [q, poeQ] = useState('')
  const col = b.colunas.find(k => k.id === c.id) ?? c
  const x = linha.v[c.id]
  const tem = new Set(Array.isArray(x) ? x : x === undefined ? [] : [String(x)])
  const varias = c.tipo === 'varias'
  const L = (col.opcoes ?? []).filter(o => plano(o.nome).includes(plano(q.trim())))
  const nova = q.trim() && !col.opcoes?.some(o => plano(o.nome) === plano(q.trim()))
  const escolhe = async (id: string) => {
    const v = varias ? (tem.has(id) ? [...tem].filter(t => t !== id) : [...tem, id]) : tem.has(id) ? undefined : id
    if ((await fazer(mudarCelula(linha.id, c.id, Array.isArray(v) && !v.length ? undefined : v))) && !varias) aoFechar()
  }
  const criar = async () => {
    const { c: com, id } = comOpcao(col, q)
    if (!(await fazer(mudarColunas(b, b.colunas.map(k => (k.id === c.id ? com : k)))))) return
    poeQ('')
    await escolhe(id)
  }
  return (
    <Dialogo titulo={c.nome} aoFechar={aoFechar}>
      <input
        data-foco={(col.opcoes?.length ?? 0) > 8 || !col.opcoes?.length ? '' : undefined}
        className="campo mb-2"
        value={q}
        onChange={e => poeQ(e.target.value)}
        aria-label="Procurar ou criar opção"
        placeholder="Procurar ou criar"
        maxLength={200}
        onKeyDown={e => {
          if (e.key !== 'Enter' || !q.trim()) return
          e.preventDefault()
          if (nova) criar()
          else if (L[0]) escolhe(L[0].id)
        }}
      />
      <ul>
        {L.map(o => (
          <li key={o.id}>
            <button type="button" aria-pressed={tem.has(o.id)} onClick={() => escolhe(o.id)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-suave">
              <i aria-hidden className="size-3 flex-none rounded-[4px]" style={{ background: `var(--m${o.cor})` }} />
              <span className="min-w-0 flex-1 wrap-anywhere">{o.nome}</span>
              {tem.has(o.id) && <Check size={19} aria-hidden className="text-tinta" />}
            </button>
          </li>
        ))}
        {nova && (
          <li>
            <button type="button" onClick={criar} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left font-semibold text-tinta hover:bg-suave">
              <Plus size={18} aria-hidden /> Criar “{q.trim()}”
            </button>
          </li>
        )}
      </ul>
      {varias && (
        <Botao jeito="cheio" className="mt-3 w-full" onClick={aoFechar}>
          Pronto
        </Botao>
      )}
    </Dialogo>
  )
}

/** Escolher linhas de outra planilha */
export function Ligar({ c, linha, aoFechar }: { c: Coluna; linha: Linha; aoFechar: () => void }) {
  const a = useMotor(c.rel)
  const [q, poeQ] = useState('')
  const x = linha.v[c.id]
  const tem = new Set(Array.isArray(x) ? x : [])
  const L = useMemo(() => (a ? a.p.linhas.map((l, i) => ({ id: l.id, nome: a.motor.titulo(a.p.id, i) })) : []), [a])
  const achados = L.filter(l => plano(l.nome).includes(plano(q.trim()))).sort((p, r) => Number(tem.has(r.id)) - Number(tem.has(p.id)))
  const troca = (id: string) => {
    const v = tem.has(id) ? [...tem].filter(t => t !== id) : [...tem, id]
    return fazer(mudarCelula(linha.id, c.id, v.length ? v : undefined))
  }
  return (
    <Dialogo titulo={c.nome} aoFechar={aoFechar}>
      <input data-foco className="campo mb-2" value={q} onChange={e => poeQ(e.target.value)} placeholder={a ? `Procurar em ${a.p.nome}` : 'Procurar'} aria-label="Procurar" />
      {!a ? (
        <Nada>A planilha ligada foi apagada.</Nada>
      ) : (
        <Lista
          key={q}
          L={achados}
          item={l => (
            <li key={l.id}>
              <button type="button" aria-pressed={tem.has(l.id)} onClick={() => troca(l.id)} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-suave">
                <span className="min-w-0 flex-1 wrap-anywhere">{l.nome || 'Sem nome'}</span>
                {tem.has(l.id) && <Check size={19} aria-hidden className="text-tinta" />}
              </button>
            </li>
          )}
        />
      )}
      {a && q.trim() && !L.some(l => plano(l.nome) === plano(q.trim())) && colTitulo(a.p.base).tipo === 'texto' && (
        <button
          type="button"
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left font-semibold text-tinta hover:bg-suave"
          onClick={async () => {
            const id = await novaLinha(a.p.base, { [colTitulo(a.p.base).id]: q.trim() }).catch(() => null)
            if (!id) return aviso('Não consegui criar a linha. Tente de novo.')
            await fazer(mudarCelula(linha.id, c.id, [...tem, id]))
            poeQ('')
          }}
        >
          <Plus size={18} aria-hidden /> Criar “{q.trim()}” em {a.p.nome}
        </button>
      )}
      <Botao jeito="cheio" className="mt-3 w-full" onClick={aoFechar}>
        Pronto
      </Botao>
    </Dialogo>
  )
}

export const DIZ_TIPO: Partial<Record<Coluna['tipo'], string>> = { numero: 'um número', moeda: 'um valor em reais', data: 'uma data, como 31/12/2026' }
/** Guarda o que foi digitado. Devolve false quando não serve, para o campo continuar aberto */
export async function guardarTexto(l: Linha, c: Coluna, s: string): Promise<boolean> {
  const x = c.tipo === 'texto' ? s || undefined : lerCelula(s, c)
  if (x === null) {
    aviso(`Esta coluna espera ${DIZ_TIPO[c.tipo] ?? 'outro tipo de valor'}.`)
    return false
  }
  if (x === l.v[c.id]) return true
  return fazer(mudarCelula(l.id, c.id, x))
}

/** Campo de uma coluna na ficha da linha: grava ao sair do campo */
export function Campo({ m, b, i, c }: { m: Motor; b: string; i: number; c: Coluna }) {
  const p = m.P.get(b)!
  const l = p.linhas[i]!
  const x = l.v[c.id]
  const [abre, poeAbre] = useState(false)
  const veio = c.tipo === 'data' ? ((x as string) ?? '') : paraEditar(x as Valor | undefined, c)
  const [s, poeS] = useState<string | null>(null)
  const id = `campo-${c.id}`
  const rotulo = <span className="mb-1 block text-[15px] font-semibold">{c.nome}</span>
  if (calculada(c))
    return (
      <div>
        {rotulo}
        <div className="flex min-h-11 items-center rounded-xl bg-suave px-3.5 py-2">
          <Mostra m={m} b={b} i={i} c={c} inteiro />
        </div>
      </div>
    )
  if (c.tipo === 'caixa')
    return (
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" className="size-6 accent-(--acento)" checked={x === true} onChange={e => fazer(mudarCelula(l.id, c.id, e.target.checked || undefined))} />
        {c.nome}
      </label>
    )
  if (c.tipo === 'escolha' || c.tipo === 'varias' || c.tipo === 'relacao')
    return (
      <div>
        {rotulo}
        <button type="button" aria-label={`${c.nome}: ${texto(m.valor(b, i, c.id)) || 'vazio'}. Mudar`} onClick={() => poeAbre(true)} className="campo flex items-center text-left">
          {x === undefined ? <span className="text-ink2">Escolher</span> : <Mostra m={m} b={b} i={i} c={c} inteiro />}
        </button>
        {abre && (c.tipo === 'relacao' ? <Ligar c={c} linha={l} aoFechar={() => poeAbre(false)} /> : <Opcoes b={p.base} c={c} linha={l} aoFechar={() => poeAbre(false)} />)}
      </div>
    )
  const sai = async () => {
    if (s === null) return
    if (await guardarTexto(l, c, s)) poeS(null)
  }
  const u = c.tipo === 'link' ? linkSeguro(s ?? veio) : null
  const comum = { id, value: s ?? veio, onBlur: sai, className: 'campo' }
  return (
    <div>
      <label htmlFor={id}>{rotulo}</label>
      {c.tipo === 'texto' ? (
        <textarea {...comum} rows={Math.min(8, Math.max(1, Math.ceil((s ?? veio).length / 46), (s ?? veio).split('\n').length))} style={{ minHeight: 46 }} onChange={e => poeS(e.target.value)} />
      ) : c.tipo === 'data' ? (
        <input {...comum} type="date" onChange={e => poeS(e.target.value)} />
      ) : (
        <input {...comum} type="text" inputMode={c.tipo === 'link' ? 'url' : 'decimal'} onChange={e => poeS(e.target.value)} onKeyDown={e => e.key === 'Enter' && sai()} />
      )}
      {u && (
        <a href={u} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-9 items-center gap-1 text-tinta underline underline-offset-3">
          Abrir link <ExternalLink size={14} aria-hidden />
        </a>
      )}
    </div>
  )
}

import { colunaFixa } from '../nucleo/sementes'
import { ArrowDown, ArrowDownAZ, ArrowLeft, ArrowRight, ArrowUpAZ, EyeOff, Plus, Trash2, X } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { aviso, fazer } from '../../app/avisos'
import type { Base, Coluna, Conta, Formato, Tipo, Visao } from '../../dados/esquema'
import { gravar, mudar } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import type { Aberta } from '../../dados/useMotor'
import { useBases, usePaginas } from '../../dados/vivo'
import { Erro, lerCelula, Motor, mostrar } from '../../motor/base'
import { FUNCOES_NOMES } from '../../motor/formula'
import { plano, quantos } from '../../motor/texto'
import { nomeLimpo } from '../../planilha/importa'
import { Botao, Dialogo, Rotulo, SoIcone } from '../../ui/ui'
import { anotar, converter, CORES_NOME, lerFormula, mesmoNome, mudarColunas, NOMES_TIPO, nomeNovo, quemUsa, verFormula } from './acoes'

const FORMATO: Record<Formato, string> = { auto: 'Automático', numero: 'Número', moeda: 'Dinheiro (R$)', porcento: 'Porcentagem', data: 'Data', texto: 'Texto' }
const CONTA: Record<Conta, string> = { conta: 'Quantas são', soma: 'Soma', media: 'Média', min: 'Menor valor', max: 'Maior valor', lista: 'Lista dos valores' }

/** Criar ou mudar uma coluna: nome, tipo e o que mais o tipo pedir */
export function EditarColuna({ a, id, visao, aoFechar }: { a: Aberta; id: string | null; visao: Visao; aoFechar: () => void }) {
  const b = a.p.base
  const velha = b.colunas.find(c => c.id === id)
  const [c, poe] = useState<Coluna>(() => velha ?? { id: novoId(), nome: '', tipo: 'texto' })
  const [f, poeF] = useState(() => (velha?.f ? '=' + verFormula(b, velha.f) : '='))
  const [erro, poeErro] = useState('')
  const [certeza, poeCerteza] = useState(false)
  const paginas = usePaginas()
  const bases = useBases()
  const muda = (x: Partial<Coluna>) => poe(o => ({ ...o, ...x }))
  const i = b.colunas.findIndex(x => x.id === c.id)
  const outras = [...(paginas?.values() ?? [])].filter(p => p.tipo === 'planilha' && !p.lixo && bases?.has(p.id)).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'))
  const relacoes = b.colunas.filter(k => k.tipo === 'relacao' && k.rel && k.id !== c.id)
  const alvo = relacoes.find(k => k.id === c.junta?.por)
  // Uma tela de módulo depende desta coluna: o nome muda à vontade, o tipo não
  const fixa = !!velha && colunaFixa(b.id, velha.id)
  const usos = velha ? quemUsa(b.id, velha.id) : []

  const salvar = async () => {
    let n: Coluna = { ...c, nome: nomeLimpo(c.nome) || (velha ? velha.nome : nomeNovo(b, NOMES_TIPO[c.tipo].replace(/ \(.*/, ''))) }
    if (b.colunas.some(k => k.id !== n.id && mesmoNome(k.nome, n.nome))) return poeErro('Já existe uma coluna com este nome.')
    if (n.tipo === 'formula') {
      try {
        n.f = lerFormula(b, f, b.colunas.some(k => k.id === n.id) ? b.colunas.map(k => (k.id === n.id ? n : k)) : [...b.colunas, n])
      } catch (e) {
        return poeErro((e as Error).message)
      }
    } else delete n.f
    if (n.tipo === 'relacao' && !n.rel) return poeErro('Escolha a planilha para ligar.')
    if (n.tipo === 'resumo' && (!n.junta?.por || (n.junta.op !== 'conta' && !n.junta.col))) return poeErro('Escolha a ligação e o que juntar dela.')
    if (n.tipo !== 'relacao') delete n.rel
    if (n.tipo !== 'resumo') delete n.junta
    if (['escolha', 'varias'].includes(n.tipo)) n.opcoes = (n.opcoes ?? []).filter(o => o.nome.trim()).map(o => ({ ...o, nome: o.nome.trim() }))
    if (!['numero', 'formula', 'resumo'].includes(n.tipo)) {
      delete n.fmt
      delete n.casas
    }
    const M = []
    let perdidos = 0
    if (velha && velha.tipo !== n.tipo && !(velha.tipo === 'escolha' && n.tipo === 'varias')) {
      const r = converter(a.motor, b.id, velha, n, lerCelula, k => mostrar(a.motor.valor(b.id, k, velha.id), velha))
      n = r.para
      if (!['escolha', 'varias'].includes(n.tipo)) delete n.opcoes
      M.push(...r.M)
      perdidos = r.perdidos
    } else if (velha?.tipo === 'escolha' && n.tipo === 'varias') for (const l of a.p.linhas) if (typeof l.v[n.id] === 'string') M.push({ tabela: 'linhas' as const, id: l.id, campos: { v: { [n.id]: [l.v[n.id] as string] } } })
    const colunas = velha ? b.colunas.map(k => (k.id === n.id ? n : k)) : [...b.colunas, n]
    if (await fazer(anotar(gravar([{ tabela: 'bases', id: b.id, campos: { colunas } }, ...M])), perdidos ? `${quantos(perdidos, 'valor não servia', 'valores não serviam')} para o tipo novo e ficou vazio.`.replace('valores não serviam para o tipo novo e ficou vazio', 'valores não serviam para o tipo novo e ficaram vazios') : undefined)) aoFechar()
  }
  const move = (d: number) => {
    const C = [...b.colunas]
    const [x] = C.splice(i, 1)
    C.splice(i + d, 0, x!)
    fazer(mudarColunas(b, C))
  }
  const ordenar = (desc: boolean) => fazer(mudar('visoes', visao.id, { ordens: [{ col: c.id, ...(desc ? { desc } : {}) }, ...(visao.ordens ?? []).filter(o => o.col !== c.id)].slice(0, 10) })).then(aoFechar)

  return (
    <Dialogo titulo={velha ? 'Coluna' : 'Nova coluna'} aoFechar={aoFechar}>
      <form
        onSubmit={e => {
          e.preventDefault()
          salvar()
        }}
        className="grid gap-4"
      >
        <Rotulo t="Nome">
          <input data-foco={velha ? undefined : ''} className="campo" value={c.nome} maxLength={120} onChange={e => (muda({ nome: e.target.value }), poeErro(''))} />
        </Rotulo>
        <Rotulo t="Tipo">
          <select className="campo" disabled={fixa} value={c.tipo} onChange={e => (muda({ tipo: e.target.value as Tipo, ...(e.target.value === 'resumo' && !c.junta && relacoes[0] ? { junta: { por: relacoes[0].id, op: 'conta' } } : {}) }), poeErro(''))}>
            {(Object.keys(NOMES_TIPO) as Tipo[]).filter(t => t !== 'resumo' || relacoes.length || c.tipo === 'resumo').map(t => (
              <option key={t} value={t}>
                {NOMES_TIPO[t]}
              </option>
            ))}
          </select>
        </Rotulo>
        {(c.tipo === 'escolha' || c.tipo === 'varias') && <ListaOpcoes c={c} muda={muda} />}
        {c.tipo === 'formula' && <EditarFormula a={a} c={c} f={f} muda={s => (poeF(s), poeErro(''))} />}
        {c.tipo === 'relacao' && (
          <Rotulo t="Ligar com">
            <select className="campo" disabled={fixa} value={c.rel ?? ''} onChange={e => muda({ rel: e.target.value || undefined })}>
              <option value="">Escolha a planilha</option>
              {outras.map(p => (
                <option key={p.id} value={p.id}>
                  {p.nome || 'Sem nome'}
                  {p.pai && paginas?.get(p.pai) ? ` (${paginas.get(p.pai)!.nome})` : ''}
                </option>
              ))}
            </select>
          </Rotulo>
        )}
        {c.tipo === 'resumo' && (
          <>
            <Rotulo t="Pela ligação">
              <select className="campo" value={c.junta?.por ?? ''} onChange={e => muda({ junta: { por: e.target.value, op: c.junta?.op ?? 'conta' } })}>
                <option value="">Escolha</option>
                {relacoes.map(k => (
                  <option key={k.id} value={k.id}>
                    {k.nome}
                  </option>
                ))}
              </select>
            </Rotulo>
            <Rotulo t="Mostrar">
              <select className="campo" value={c.junta?.op ?? 'conta'} onChange={e => muda({ junta: { ...c.junta!, por: c.junta?.por ?? '', op: e.target.value as Conta } })}>
                {(Object.keys(CONTA) as Conta[]).map(k => (
                  <option key={k} value={k}>
                    {CONTA[k]}
                  </option>
                ))}
              </select>
            </Rotulo>
            {c.junta && c.junta.op !== 'conta' && (
              <Rotulo t="Da coluna">
                <select className="campo" value={c.junta.col ?? ''} onChange={e => muda({ junta: { ...c.junta!, col: e.target.value || undefined } })}>
                  <option value="">Escolha</option>
                  {bases?.get(alvo?.rel ?? '')?.colunas.map(k => (
                    <option key={k.id} value={k.id}>
                      {k.nome}
                    </option>
                  ))}
                </select>
              </Rotulo>
            )}
          </>
        )}
        {['numero', 'formula', 'resumo'].includes(c.tipo) && (
          <div className="grid grid-cols-2 gap-3">
            <Rotulo t="Mostrar como">
              <select className="campo" value={c.fmt ?? 'auto'} onChange={e => muda({ fmt: e.target.value === 'auto' ? undefined : (e.target.value as Formato) })}>
                {(Object.keys(FORMATO) as Formato[]).filter(k => c.tipo !== 'numero' || ['auto', 'numero', 'porcento'].includes(k)).filter(k => k !== 'numero' || c.tipo !== 'numero' || c.fmt === 'numero').map(k => (
                  <option key={k} value={k}>
                    {FORMATO[k]}
                  </option>
                ))}
              </select>
            </Rotulo>
            <Rotulo t="Casas decimais">
              <select className="campo" value={c.casas ?? ''} onChange={e => muda({ casas: e.target.value === '' ? undefined : +e.target.value })}>
                <option value="">Automático</option>
                {[0, 1, 2, 3, 4].map(n => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </Rotulo>
          </div>
        )}
        {erro && (
          <p role="alert" className="font-semibold text-alerta">
            {erro}
          </p>
        )}
        <Botao type="submit" jeito="cheio">
          {velha ? 'Guardar' : 'Criar coluna'}
        </Botao>
      </form>
      {velha && (
        <div className="mt-5 flex flex-wrap items-center gap-1 border-t border-linha pt-3">
          <SoIcone rotulo="Mover para a esquerda" disabled={i <= 0} className="disabled:opacity-40" onClick={() => move(-1)}>
            <ArrowLeft size={20} aria-hidden />
          </SoIcone>
          <SoIcone rotulo="Mover para a direita" disabled={i >= b.colunas.length - 1} className="disabled:opacity-40" onClick={() => move(1)}>
            <ArrowRight size={20} aria-hidden />
          </SoIcone>
          <SoIcone rotulo="Ordem crescente" onClick={() => ordenar(false)}>
            <ArrowDownAZ size={20} aria-hidden />
          </SoIcone>
          <SoIcone rotulo="Ordem decrescente" onClick={() => ordenar(true)}>
            <ArrowUpAZ size={20} aria-hidden />
          </SoIcone>
          <SoIcone rotulo="Esconder nesta visão" onClick={() => fazer(mudar('visoes', visao.id, { ocultas: [...(visao.ocultas ?? []), c.id] }), 'Coluna escondida nesta visão.').then(aoFechar)}>
            <EyeOff size={20} aria-hidden />
          </SoIcone>
          {b.colunas.length > 1 && !fixa && (
            <Botao jeito="risco" className="ml-auto" onClick={() => poeCerteza(true)}>
              <Trash2 size={18} aria-hidden /> Apagar
            </Botao>
          )}
          {certeza && (
            <div role="alert" className="mt-2 w-full rounded-xl bg-suave p-4">
              <p>
                A coluna e o que está escrito nela saem da planilha.
                {usos.length > 0 && ` Estas contas usam a coluna e vão parar de funcionar: ${usos.join(', ')}.`}
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <Botao onClick={() => poeCerteza(false)}>Cancelar</Botao>
                <Botao
                  className="bg-alerta! text-papel!"
                  onClick={async () => {
                    const M = a.p.linhas.filter(l => l.v[c.id] !== undefined).map(l => ({ tabela: 'linhas' as const, id: l.id, campos: { v: { [c.id]: undefined } } }))
                    const total = b.total && Object.fromEntries(Object.entries(b.total).filter(([k]) => k !== c.id))
                    await fazer(anotar(gravar([{ tabela: 'bases', id: b.id, campos: { colunas: b.colunas.filter(k => k.id !== c.id), total } }, ...M])), 'Coluna apagada.')
                    aoFechar()
                  }}
                >
                  Apagar coluna
                </Botao>
              </div>
            </div>
          )}
        </div>
      )}
    </Dialogo>
  )
}

function ListaOpcoes({ c, muda }: { c: Coluna; muda: (x: Partial<Coluna>) => void }) {
  const O = c.opcoes ?? []
  const troca = (id: string, x: Partial<(typeof O)[number]>) => muda({ opcoes: O.map(o => (o.id === id ? { ...o, ...x } : o)) })
  return (
    <fieldset>
      <legend className="mb-1 text-[15px] font-semibold">Opções</legend>
      <ul className="grid gap-2">
        {O.map((o, i) => (
          <li key={o.id} className="flex items-center gap-1.5">
            <button type="button" aria-label={`Cor de ${o.nome || 'opção'}: ${CORES_NOME[o.cor]}. Trocar`} title="Trocar a cor" onClick={() => troca(o.id, { cor: (o.cor + 1) % 8 })} className="grid size-11 flex-none place-items-center rounded-xl hover:bg-suave">
              <i aria-hidden className="size-5 rounded-md" style={{ background: `var(--m${o.cor})` }} />
            </button>
            <input className="campo" aria-label={`Opção ${i + 1}`} value={o.nome} maxLength={200} autoFocus={!o.nome} onChange={e => troca(o.id, { nome: e.target.value })} />
            {i > 0 && (
              <SoIcone rotulo={`Subir ${o.nome}`} onClick={() => muda({ opcoes: O.map((x, k) => (k === i - 1 ? O[i]! : k === i ? O[i - 1]! : x)) })}>
                <ArrowDown size={18} aria-hidden className="rotate-180" />
              </SoIcone>
            )}
            <SoIcone rotulo={`Tirar ${o.nome}`} onClick={() => muda({ opcoes: O.filter(x => x.id !== o.id) })}>
              <X size={18} aria-hidden />
            </SoIcone>
          </li>
        ))}
      </ul>
      <Botao className="mt-2" onClick={() => muda({ opcoes: [...O, { id: novoId(), nome: '', cor: O.length % 8 }] })}>
        <Plus size={18} aria-hidden /> Opção
      </Botao>
    </fieldset>
  )
}

const EXEMPLOS: [string, string][] = [
  ['Saldo que vai somando', '=ACUMULADO([Valor])'],
  ['Condição', '=SE([Valor] > 100; "alto"; "baixo")'],
  ['Contar em outra planilha', '=CONT.SES([Planilha].[Coluna]; [Nome]; [Planilha].[Status]; "Feito")'],
  ['Somar em outra planilha', '=SOMASES([Planilha].[Valor]; [Planilha].[Mês]; [Mês])'],
  ['Dias que faltam', '=[Data] - HOJE()'],
  ['Parte do total', '=[Valor] / SOMA([Valor])'],
]
/** Escrever a fórmula com ajuda: sugere colunas e funções enquanto digita e mostra o resultado na hora */
export function EditarFormula({ a, c, f, muda, total }: { a: Aberta; c: Coluna; f: string; muda: (s: string) => void; total?: boolean }) {
  const r = useRef<HTMLTextAreaElement>(null)
  const [pos, poePos] = useState(f.length)
  // Depois de pôr uma sugestão, o cursor continua logo depois dela
  const mira = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (mira.current === null) return
    r.current?.focus()
    r.current?.setSelectionRange(mira.current, mira.current)
    mira.current = null
  }, [f])
  const b = a.p.base
  const paginas = usePaginas()
  const bases = useBases()
  const antes = f.slice(0, pos)
  const pedaco = /(?:\[([^\][]*)\]\.)?\[([^\][]*)$/.exec(antes)
  const palavra = pedaco ? null : /[A-Za-zÀ-ÿ.]{2,}$/.exec(antes.replace(/"[^"]*("|$)/g, m => ' '.repeat(m.length)))
  const planilhas = [...(paginas?.values() ?? [])].filter(p => p.tipo === 'planilha' && !p.lixo && p.id !== b.id && bases?.has(p.id))
  const sugere: { t: string; poe: string; corta: number }[] = pedaco
    ? pedaco[1] !== undefined
      ? (() => {
          const eu = paginas?.get(b.id)
          const P = planilhas.filter(p => mesmoNome(p.nome, pedaco[1]!.split('/').at(-1)!))
          const p = P.find(p => p.pai === eu?.pai) ?? P[0]
          return (bases?.get(p?.id ?? '')?.colunas ?? []).filter(k => plano(k.nome).includes(plano(pedaco[2]!))).map(k => ({ t: k.nome, poe: k.nome + ']', corta: pedaco[2]!.length }))
        })()
      : [
          ...b.colunas.filter(k => k.id !== c.id && plano(k.nome).includes(plano(pedaco[2]!))).map(k => ({ t: k.nome, poe: k.nome + ']', corta: pedaco[2]!.length })),
          ...planilhas.filter(p => plano(p.nome).includes(plano(pedaco[2]!))).map(p => ({ t: `${p.nome}…`, poe: p.nome + '].[', corta: pedaco[2]!.length })),
        ]
    : palavra
      ? FUNCOES_NOMES.filter(n => plano(n).startsWith(plano(palavra[0]))).map(n => ({ t: n, poe: n + '(', corta: palavra[0].length }))
      : []
  const poeTexto = (s: string, corta = 0) => {
    const novo = f.slice(0, pos - corta) + s + f.slice(pos)
    const p = pos - corta + s.length
    mira.current = p
    muda(novo)
    poePos(p)
  }
  const previa = useMemo(() => {
    if (!f.replace('=', '').trim()) return null
    try {
      const g = lerFormula(b, f, b.colunas.some(k => k.id === c.id) ? undefined : [...b.colunas, { ...c, nome: c.nome || 'nova' }])
      const n: Coluna = { ...c, tipo: 'formula', f: g }
      const base: Base = total ? { ...b, total: { ...b.total, [c.id]: '=' + g } } : { ...b, colunas: b.colunas.some(k => k.id === c.id) ? b.colunas.map(k => (k.id === c.id ? n : k)) : [...b.colunas, n] }
      const m = new Motor(new Map([...a.motor.P, [b.id, { ...a.p, base }]]), a.motor.hoje)
      if (total) {
        const v = m.total(b.id, c.id)
        return { ok: !(v instanceof Erro), t: mostrar(v, c) || 'vazio' }
      }
      if (!a.p.linhas.length) return { ok: true, t: 'a planilha ainda não tem linhas' }
      const V = a.p.linhas.slice(0, 3).map((_, i) => m.valor(b.id, i, c.id))
      const e = V.find(v => v instanceof Erro) as Erro | undefined
      return { ok: !e, t: e ? e.msg : V.map(v => mostrar(v, n) || 'vazio').join(' · ') }
    } catch (e) {
      return { ok: false, t: (e as Error).message }
    }
  }, [f, c, a])
  return (
    <div>
      <label className="block">
        <span className="mb-1 block text-[15px] font-semibold">Fórmula</span>
        <textarea
          ref={r}
          className="campo font-mono text-[15px]!"
          rows={3}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          value={f}
          onChange={e => (muda(e.target.value), poePos(e.target.selectionStart))}
          onSelect={e => poePos(e.currentTarget.selectionStart)}
          onKeyDown={e => {
            if (e.key === 'Tab' && sugere[0] && !e.shiftKey) {
              e.preventDefault()
              poeTexto(sugere[0].poe, sugere[0].corta)
            }
          }}
        />
      </label>
      {sugere.length > 0 && (
        <div role="group" aria-label="Sugestões" className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1">
          {sugere.slice(0, 14).map(s => (
            <button key={s.t} type="button" onPointerDown={e => e.preventDefault()} onClick={() => poeTexto(s.poe, s.corta)} className="min-h-10 flex-none rounded-lg bg-suave px-3 text-[15px] hover:bg-forte">
              {s.t}
            </button>
          ))}
        </div>
      )}
      {previa && (
        <p aria-live="polite" className={`mt-1.5 text-[15px] wrap-anywhere ${previa.ok ? 'text-ink2' : 'text-alerta'}`}>
          {previa.ok ? `${total ? 'Resultado' : 'Primeiras linhas'}: ` : ''}
          {previa.t}
        </p>
      )}
      <details className="mt-1.5">
        <summary className="flex min-h-10 items-center font-semibold text-tinta">Ajuda com fórmulas</summary>
        <p className="text-[15px]">
          Escreva colunas entre colchetes: <code>[Valor]</code> é o valor da linha. Dentro de SOMA e das contas com condição, vale a coluna inteira. Para usar outra planilha: <code>[Planilha].[Coluna]</code>. Nomes em inglês também funcionam.
        </p>
        <ul className="mt-2 grid gap-1">
          {EXEMPLOS.map(([n, e]) => (
            <li key={n}>
              <button type="button" onClick={() => (muda(e), poePos(e.length), aviso('Troque os nomes pelos das suas colunas.'))} className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-suave">
                <span className="block text-[15px] font-semibold">{n}</span>
                <code className="text-[14px] wrap-anywhere">{e}</code>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[14.5px] text-ink2 wrap-anywhere">Funções: {FUNCOES_NOMES.join(', ')}.</p>
      </details>
    </div>
  )
}

/** A linha do total: uma conta pronta ou uma fórmula própria */
export function EditarTotal({ a, id, aoFechar }: { a: Aberta; id: string; aoFechar: () => void }) {
  const b = a.p.base
  const c = b.colunas.find(k => k.id === id)!
  const atual = b.total?.[id]
  const PRONTAS: [string, string | undefined][] = [
    ['Nada', undefined],
    ['Soma', `=SOMA([[${id}]])`],
    ['Média', `=MÉDIA([[${id}]])`],
    ['Menor', `=MÍNIMO([[${id}]])`],
    ['Maior', `=MÁXIMO([[${id}]])`],
    ['Quantas preenchidas', `=CONT.VALORES([[${id}]])`],
  ]
  const propria = atual !== undefined && !PRONTAS.some(([, f]) => f === atual)
  const [f, poeF] = useState<string | null>(propria ? (atual.startsWith('=') ? '=' + verFormula(b, atual.slice(1)) : atual) : null)
  const [erro, poeErro] = useState('')
  const guarda = async (x: string | undefined) => {
    const total = Object.fromEntries(Object.entries({ ...b.total, [id]: x }).filter(([, v]) => v !== undefined)) as Record<string, string>
    if (await fazer(anotar(mudar('bases', b.id, { total: Object.keys(total).length ? total : undefined })))) aoFechar()
  }
  return (
    <Dialogo titulo={`Total de ${c.nome}`} aoFechar={aoFechar}>
      <ul>
        {PRONTAS.map(([n, x]) => (
          <li key={n}>
            <button type="button" aria-pressed={x === atual} onClick={() => guarda(x)} className={`flex min-h-11 w-full items-center rounded-xl px-3 text-left hover:bg-suave ${x === atual ? 'font-bold text-tinta' : ''}`}>
              {n}
            </button>
          </li>
        ))}
      </ul>
      {f === null ? (
        <Botao className="mt-2" onClick={() => poeF('=')}>
          Escrever fórmula ou texto
        </Botao>
      ) : (
        <div className="mt-3 grid gap-3">
          <EditarFormula a={a} c={c} f={f} muda={s => (poeF(s), poeErro(''))} total />
          {erro && (
            <p role="alert" className="font-semibold text-alerta">
              {erro}
            </p>
          )}
          <Botao
            jeito="cheio"
            onClick={() => {
              if (!f.startsWith('=')) return guarda(f.trim() || undefined)
              try {
                guarda('=' + lerFormula(b, f))
              } catch (e) {
                poeErro((e as Error).message)
              }
            }}
          >
            Guardar
          </Botao>
        </div>
      )}
    </Dialogo>
  )
}

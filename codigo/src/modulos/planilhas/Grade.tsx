import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Maximize2, Plus } from 'lucide-react'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { aviso, fazer } from '../../app/avisos'
import type { Coluna, Valor, Visao } from '../../dados/esquema'
import { gravar, type Mudanca } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import type { Aberta } from '../../dados/useMotor'
import { aDireita, Data, lerCelula, mostrar, paraEditar, type Motor } from '../../motor/base'
import { juntar } from '../../motor/formula'
import { quantos } from '../../motor/texto'
import { lerCsv } from '../../planilha/csv'
import { anotar, comOpcao, desfazerUltimo, mudarCelula, mudarColunas, novaLinha } from './acoes'
import { deHoje, justa, largura, queCresce } from './largura'
import { calculada, guardarTexto, Ligar, Mostra, Opcoes } from './campos'
import { chaveParada, useParada, type NoAlto } from './useParada'

const ALT = 44
const CALHA = 48

type Item = { g: string; n: number } | { i: number }
interface Ponto {
  l: number
  c: number
}
interface Props {
  a: Aberta
  visao: Visao
  /** Posições das linhas que passam no filtro, na ordem */
  L: number[]
  colunas: Coluna[]
  filtrada: boolean
  /** Há uma procura escrita */
  procura?: boolean
  abrirLinha: (id: string) => void
  abrirColuna: (id: string | null) => void
  abrirTotal: (id: string) => void
  /** Dentro de um quadro do Painel: altura na tela, tamanho em relação ao normal e a coluna de data, para abrir em hoje enquanto a pessoa não rolar.
      `ir` muda a cada toque em "Ir para hoje" */
  mini?: { alt: number; zoom: number; dia?: string; ir?: number }
}

/** A tabela. Só desenha as linhas que estão na tela, por isso milhares delas não pesam */
export function Grade({ a, visao, L, colunas: C, filtrada, procura, abrirLinha, abrirColuna, abrirTotal, mini }: Props) {
  const { motor: m, p } = a
  const caixa = useRef<HTMLDivElement>(null)
  const [topo, poeTopo] = useState(0)
  const [alt, poeAlt] = useState(520)
  const [sel, poeSel] = useState<Ponto | null>(null)
  const [ancora, poeAncora] = useState<Ponto | null>(null)
  const [edita, poeEdita] = useState<{ id: string; c: string; s: string } | null>(null)
  const [escolhe, poeEscolhe] = useState<{ id: string; c: string } | null>(null)
  const [fechados, poeFechados] = useState<Set<string>>(new Set())
  const [arrasta, poeArrasta] = useState<{ id: string; larg: number } | null>(null)

  const itens = useMemo<Item[]>(() => {
    const g = visao.por && m.coluna(p.id, visao.por)
    if (!g) return L.map(i => ({ i }))
    const G = new Map<string, number[]>()
    for (const i of L) {
      const k = mostrar(m.valor(p.id, i, g.id), g)
      const l = G.get(k)
      if (l) l.push(i)
      else G.set(k, [i])
    }
    return [...G].flatMap(([k, I]) => [{ g: k, n: I.length }, ...(fechados.has(k) ? [] : I.map(i => ({ i })))])
  }, [L, m, visao.por, fechados])

  // A tabela ocupa o que sobra da tela, sem empurrar a página
  const naAltura = mini && mini.alt / mini.zoom
  useLayoutEffect(() => {
    if (naAltura) return poeAlt(naAltura)
    const mede = () => {
      const e = caixa.current
      if (!e) return
      const y = e.getBoundingClientRect().top + scrollY
      poeAlt(Math.max(300, innerHeight - y - (innerWidth < 768 ? 134 : 34)))
    }
    mede()
    addEventListener('resize', mede)
    return () => removeEventListener('resize', mede)
  }, [visao.id, naAltura])
  // No quadro do Painel, a coluna que a pessoa nunca alargou ocupa só o que o conteúdo dela pede
  const justas = useMemo(() => (mini ? new Map(C.filter(c => !c.larg).map(c => [c.id, justa(c, L.slice(0, 300).map(i => (c.tipo === 'caixa' ? '' : mostrar(m.valor(p.id, i, c.id), c))))])) : null), [!mini, C, L, m, p.linhas])
  const larguras = C.map(c => (arrasta?.id === c.id ? arrasta.larg : (justas?.get(c.id) ?? largura(c))))
  const cresce = justas ? C.findIndex(c => c.id === queCresce(C, justas)) : -1
  const tam = (k: number, w = larguras[k]) => (k === cresce ? { flex: `1 0 ${w}px` } : { width: w })
  const total = CALHA + larguras.reduce((s, x) => s + x, 0) + 56
  // Reabre onde a pessoa parou. Se ela nunca rolou, um cronograma abre em hoje ou, sem nada hoje, no próximo dia que tiver, com o título do grupo junto
  const rolou = useParada(
    {
      caixa,
      chave: chaveParada(p.id, visao.id),
      L: () => itens.map((x): NoAlto => ('i' in x ? { i: p.linhas[x.i]!.id } : { g: x.g })),
      pronta: !a.vindo && itens.length > 0,
      procura,
      quadro: !!mini,
      hoje: () => {
        if (!mini?.dia) return 0
        const k = deHoje(itens.map(x => ('i' in x ? m.valor(p.id, x.i, mini.dia!) : null)).map(v => (v instanceof Data ? v.iso : '')), m.hoje)
        return k > 0 ? (k - 1) * ALT : 0
      },
      ir: mini?.ir,
      mede: `${alt} ${total}`,
    },
    ALT,
  )
  const de = Math.max(0, Math.floor(topo / ALT) - 6)
  const ate = Math.min(itens.length, Math.ceil((topo + alt) / ALT) + 6)
  const linhaDe = (l: number) => {
    const x = itens[l]
    return x && 'i' in x ? p.linhas[x.i] : undefined
  }

  const mostra = (pt: Ponto) => {
    const e = caixa.current!
    const y = pt.l * ALT
    const cab = ALT
    if (y < e.scrollTop) e.scrollTop = y
    else if (y + ALT * 2 + cab > e.scrollTop + e.clientHeight) e.scrollTop = y + ALT * 2 + cab - e.clientHeight
    const x = CALHA + larguras.slice(0, pt.c).reduce((s, n) => s + n, 0)
    const w = larguras[pt.c] ?? 0
    const fixo = innerWidth >= 768 ? CALHA + (larguras[0] ?? 0) : CALHA
    if (pt.c && x - fixo < e.scrollLeft) e.scrollLeft = Math.max(0, x - fixo)
    else if (x + w > e.scrollLeft + e.clientWidth) e.scrollLeft = x + w - e.clientWidth
  }
  const vai = (l: number, c: number, estende = false) => {
    // Pula os títulos de grupo
    const passo = l >= (sel?.l ?? 0) ? 1 : -1
    let k = Math.min(itens.length - 1, Math.max(0, l))
    while (itens[k] && 'g' in itens[k]! && itens[k + passo]) k += passo
    if (!itens[k] || 'g' in itens[k]!) return
    const pt = { l: k, c: Math.min(C.length - 1, Math.max(0, c)) }
    poeSel(pt)
    if (!estende) poeAncora(pt)
    mostra(pt)
  }
  const comeca = (pt: Ponto, s?: string) => {
    const l = linhaDe(pt.l)
    const c = C[pt.c]
    if (!l || !c) return
    if (calculada(c)) return void (s === undefined && abrirColuna(c.id))
    if (c.tipo === 'caixa') return void fazer(mudarCelula(l.id, c.id, l.v[c.id] === true ? undefined : true))
    if (['escolha', 'varias', 'relacao'].includes(c.tipo)) return poeEscolhe({ id: l.id, c: c.id })
    poeEdita({ id: l.id, c: c.id, s: s ?? (c.tipo === 'data' ? ((l.v[c.id] as string) ?? '') : paraEditar(l.v[c.id] as Valor | undefined, c)) })
  }
  const volta = () => caixa.current?.focus({ preventScroll: true })
  const fecha = async (guarda: boolean, dl = 0, dc = 0) => {
    const e = edita
    if (!e) return
    const l = p.linhas[m.posicao(p.id, e.id) ?? -1]
    const c = C.find(c => c.id === e.c)
    if (guarda && l && c && !(await guardarTexto(l, c, e.s))) return
    poeEdita(null)
    if (dl || dc) {
      volta()
      if (sel) vai(sel.l + dl, sel.c + dc)
    } else if (!guarda) volta()
  }
  const faixa = sel && ancora ? { l1: Math.min(sel.l, ancora.l), l2: Math.max(sel.l, ancora.l), c1: Math.min(sel.c, ancora.c), c2: Math.max(sel.c, ancora.c) } : null
  const limpar = () => {
    if (!faixa) return
    const M: Mudanca[] = []
    for (let l = faixa.l1; l <= faixa.l2; l++) {
      const x = linhaDe(l)
      if (x) M.push({ tabela: 'linhas', id: x.id, campos: { v: Object.fromEntries(C.slice(faixa.c1, faixa.c2 + 1).filter(c => !calculada(c)).map(c => [c.id, undefined])) } })
    }
    if (M.length) fazer(anotar(gravar(M)), M.length > 1 ? 'Células esvaziadas.' : undefined)
  }
  const nova = async (v?: Record<string, Valor>) => {
    try {
      const id = await novaLinha(p.base, v, visao)
      poeEspera(id)
    } catch (e) {
      console.error(e)
      aviso('Não consegui criar a linha. Tente de novo.')
    }
  }
  // Depois de criar, leva até a linha nova e já abre o primeiro campo
  const [espera, poeEspera] = useState<string | null>(null)
  useEffect(() => {
    if (!espera) return
    const i = m.posicao(p.id, espera)
    if (i === undefined) return
    poeEspera(null)
    const l = itens.findIndex(x => 'i' in x && x.i === i)
    if (l < 0) return aviso('A linha foi criada, mas o filtro desta visão a esconde.', 'Abrir', () => abrirLinha(espera))
    const c = Math.max(0, C.findIndex(c => c.tipo === 'texto' && p.linhas[i]!.v[c.id] === undefined))
    poeSel({ l, c })
    poeAncora({ l, c })
    requestAnimationFrame(() => {
      mostra({ l, c })
      if (C[c]?.tipo === 'texto') comeca({ l, c })
    })
  }, [espera, m])
  // Um gasto entrou nesta planilha vindo de fora: a linha dele fica à vista e marcada
  const [veio, poeVeio] = useState<string | null>(null)
  useEffect(() => {
    const f = (e: Event) => {
      const x = (e as CustomEvent<{ base: string; linha: string }>).detail
      if (x.base === p.id) poeVeio(x.linha), poeFechados(new Set())
    }
    addEventListener('mesa-entrou', f)
    return () => removeEventListener('mesa-entrou', f)
  }, [p.id])
  useEffect(() => {
    const i = veio ? m.posicao(p.id, veio) : undefined
    if (i === undefined) return
    poeVeio(null)
    const l = itens.findIndex(x => 'i' in x && x.i === i)
    // Um filtro pode esconder a linha: ela fica guardada, e a tela não se mexe
    if (l < 0) return
    poeSel({ l, c: 0 })
    poeAncora({ l, c: C.length - 1 })
    requestAnimationFrame(() => caixa.current && mostra({ l, c: 0 }))
  }, [veio, itens])

  const colar = async (t: string) => {
    if (!sel) return
    const T = lerCsv(t.replace(/\r?\n$/, ''), '\t')
    const novas = new Map(p.base.colunas.map(c => [c.id, c]))
    const M: Mudanca[] = []
    let ruins = 0
    let ordem = p.linhas.at(-1)?.ordem ?? -1
    let l = sel.l
    // Uma célula só copiada para uma área selecionada enche a área inteira
    const area = T.length === 1 && T[0]!.length === 1 && faixa && (faixa.l2 > faixa.l1 || faixa.c2 > faixa.c1)
    const linhasT = area ? Array.from({ length: faixa.l2 - faixa.l1 + 1 }, () => Array(faixa.c2 - faixa.c1 + 1).fill(T[0]![0]) as string[]) : T
    if (area) l = faixa.l1
    const c0 = area ? faixa.c1 : sel.c
    for (const vals of linhasT) {
      while (itens[l] && 'g' in itens[l]!) l++
      const x = linhaDe(l++)
      const v: Record<string, Valor | undefined> = {}
      vals.forEach((s, k) => {
        const c = C[c0 + k] && novas.get(C[c0 + k]!.id)
        if (!c || calculada(c) || c.tipo === 'relacao') return
        const r = lerCelula(s, c, nome => {
          const at = novas.get(c.id)!
          if ((at.opcoes?.length ?? 0) >= 500) return null
          const ja = at.opcoes?.find(o => o.nome.toLowerCase() === nome.toLowerCase())
          if (ja) return ja.id
          const o = comOpcao(at, nome)
          novas.set(c.id, o.c)
          return o.id
        })
        if (r === null) ruins++
        else v[c.id] = r
      })
      if (x) M.push({ tabela: 'linhas', id: x.id, campos: { v } })
      else M.push({ tabela: 'linhas', id: novoId(), campos: { base: p.id, ordem: ++ordem, v } })
    }
    if ([...novas.values()].some((c, i) => c !== p.base.colunas[i])) M.unshift({ tabela: 'bases', id: p.id, campos: { colunas: [...novas.values()] } })
    await fazer(anotar(gravar(M)), `${quantos(linhasT.length, 'linha colada', 'linhas coladas')}${ruins ? `. ${quantos(ruins, 'valor não cabia', 'valores não cabiam')} na coluna` : ''}.`)
  }
  const copiar = () => {
    if (!faixa) return ''
    const R: string[] = []
    for (let l = faixa.l1; l <= faixa.l2; l++) {
      const x = itens[l]
      if (x && 'i' in x) R.push(C.slice(faixa.c1, faixa.c2 + 1).map(c => mostrar(m.valor(p.id, x.i, c.id), c)).map(s => (/[\t\n"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)).join('\t'))
    }
    return R.join('\n')
  }

  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    const ctrl = e.ctrlKey || e.metaKey
    if (ctrl && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      return void desfazerUltimo().then(f => f && aviso('Desfeito.'))
    }
    if (!sel) {
      if (e.key.startsWith('Arrow')) e.preventDefault(), vai(0, 0)
      return
    }
    const pag = Math.max(1, Math.floor(alt / ALT) - 3)
    const passos: Record<string, [number, number]> = { ArrowDown: [ctrl ? 1e7 : 1, 0], ArrowUp: [ctrl ? -1e7 : -1, 0], ArrowRight: [0, ctrl ? 1e4 : 1], ArrowLeft: [0, ctrl ? -1e4 : -1], PageDown: [pag, 0], PageUp: [-pag, 0], Home: [ctrl ? -1e7 : 0, -1e4], End: [ctrl ? 1e7 : 0, 1e4] }
    const d = passos[e.key]
    if (d) {
      e.preventDefault()
      vai(sel.l + d[0], sel.c + d[1], e.shiftKey)
    } else if (e.key === 'Tab') {
      if ((e.shiftKey && !sel.c) || (!e.shiftKey && sel.c === C.length - 1)) return
      e.preventDefault()
      vai(sel.l, sel.c + (e.shiftKey ? -1 : 1))
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault()
      const l = linhaDe(sel.l)
      if (ctrl && l) abrirLinha(l.id)
      else comeca(sel)
    } else if (e.key === ' ') {
      e.preventDefault()
      const l = linhaDe(sel.l)
      if (C[sel.c]?.tipo === 'caixa') comeca(sel)
      else if (l) abrirLinha(l.id)
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      limpar()
    } else if (e.key === 'Escape') {
      poeSel(null)
      poeAncora(null)
    } else if (e.key.length === 1 && !ctrl && !e.altKey) {
      e.preventDefault()
      comeca(sel, C[sel.c]?.tipo === 'data' ? undefined : e.key)
    }
  }

  const redimensiona = (c: Coluna) => (e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const x0 = e.clientX
    const w0 = larguras[C.indexOf(c)] ?? largura(c)
    const alvo = e.currentTarget
    alvo.setPointerCapture(e.pointerId)
    let larg = w0
    const move = (ev: Event) => {
      larg = Math.round(Math.min(900, Math.max(60, w0 + ((ev as PointerEvent).clientX - x0) / (mini?.zoom ?? 1))))
      poeArrasta({ id: c.id, larg })
    }
    const solta = () => {
      alvo.removeEventListener('pointermove', move)
      alvo.removeEventListener('pointerup', solta)
      alvo.removeEventListener('pointercancel', solta)
      if (larg !== w0) fazer(mudarColunas(p.base, p.base.colunas.map(k => (k.id === c.id ? { ...k, larg } : k)))).then(() => poeArrasta(null))
      else poeArrasta(null)
    }
    alvo.addEventListener('pointermove', move)
    alvo.addEventListener('pointerup', solta)
    alvo.addEventListener('pointercancel', solta)
  }

  // As linhas da tabela só se redesenham quando mudam, então chamam sempre a versão atual destas ações
  const agir = useRef<Agir>(null!)
  agir.current = {
    muda: s => poeEdita(e => e && { ...e, s }),
    fecha,
    abrir: abrirLinha,
    toca: (l, c, e) => {
      if (e.shiftKey && sel) return vai(l, c, true)
      // Primeiro toque seleciona; no toque de dedo ou no segundo clique, já edita
      const mesma = sel?.l === l && sel.c === c && faixa?.l1 === faixa?.l2 && faixa?.c1 === faixa?.c2
      poeSel({ l, c })
      poeAncora({ l, c })
      if (mesma || (e.nativeEvent as PointerEvent).pointerType === 'touch' || C[c]?.tipo === 'caixa') comeca({ l, c })
    },
  }
  const totais = p.base.total ?? {}
  const verTotal = (c: Coluna) => {
    const f = totais[c.id]
    if (f === undefined) return ''
    const k = filtrada && /^=(SOMA|MÉDIA|MÍNIMO|MÁXIMO)\(\[\[(?:([\w-]+)\.)?([\w-]+)\]\]\)$/.exec(f)
    if (k && k[3] === c.id && (!k[2] || k[2] === p.id)) return mostrar(juntar({ SOMA: 'soma', 'MÉDIA': 'media', 'MÍNIMO': 'min', 'MÁXIMO': 'max' }[k[1]!]!, [L.map(i => m.valor(p.id, i, c.id))]), c)
    return mostrar(m.total(p.id, c.id), c)
  }
  const ordem = new Map(visao.ordens?.map(o => [o.col, o]))
  const naEscolha = escolhe && p.linhas[m.posicao(p.id, escolhe.id) ?? -1]
  const colEscolha = escolhe && p.base.colunas.find(c => c.id === escolhe.c)

  return (
    <>
      <div
        ref={caixa}
        role="grid"
        aria-label={p.nome}
        aria-rowcount={itens.length + 1}
        aria-colcount={C.length}
        tabIndex={0}
        onScroll={e => (poeTopo(e.currentTarget.scrollTop), rolou(e.currentTarget))}
        onKeyDown={tecla}
        onCopy={e => {
          if (noCampo(e.target) || !faixa) return
          e.preventDefault()
          e.clipboardData.setData('text/plain', copiar())
        }}
        onCut={e => {
          if (noCampo(e.target) || !faixa) return
          e.preventDefault()
          e.clipboardData.setData('text/plain', copiar())
          limpar()
        }}
        onPaste={e => {
          if (noCampo(e.target)) return
          e.preventDefault()
          colar(e.clipboardData.getData('text/plain'))
        }}
        className={`isolate relative overflow-auto overscroll-x-contain border-linha focus-visible:outline-offset-[-3px] ${mini ? '' : '-mx-4 border-y md:mx-0 md:rounded-xl md:border'}`}
        style={{ maxHeight: alt, zoom: mini?.zoom }}
      >
        <div style={{ width: total, minWidth: mini && '100%', height: (itens.length + 1) * ALT + ALT * (Object.keys(totais).length ? 2 : 1) }} className="relative">
          <div role="row" aria-rowindex={1} className="sticky top-0 z-20 flex border-b border-linha bg-solido" style={{ height: ALT }}>
            <span className="sticky left-0 z-20 flex-none bg-solido" style={{ width: CALHA }} />
            {C.map((c, k) => {
              const o = ordem.get(c.id)
              return (
                <div key={c.id} role="columnheader" aria-colindex={k + 1} aria-sort={o ? (o.desc ? 'descending' : 'ascending') : undefined} className={`relative flex flex-none bg-solido ${k ? '' : 'z-10 md:sticky md:left-12'}`} style={tam(k)}>
                  <button type="button" onClick={() => abrirColuna(c.id)} className="flex min-w-0 flex-1 items-center gap-1 px-3 text-left text-[15px] font-semibold hover:bg-forte">
                    <span className="truncate">{c.nome}</span>
                    {o && (o.desc ? <ArrowDown size={15} aria-hidden className="flex-none" /> : <ArrowUp size={15} aria-hidden className="flex-none" />)}
                  </button>
                  <span aria-hidden onPointerDown={redimensiona(c)} className="absolute inset-y-0 -right-1 z-10 hidden w-2.5 cursor-col-resize touch-none hover:bg-acento md:block" />
                </div>
              )
            })}
            <button type="button" aria-label="Nova coluna" title="Nova coluna" onClick={() => abrirColuna(null)} className="grid w-14 flex-none place-items-center text-ink2 hover:bg-forte hover:text-ink">
              <Plus size={20} aria-hidden />
            </button>
          </div>
          {itens.slice(de, ate).map((x, k) => {
            const l = de + k
            const y = ALT + l * ALT
            if ('g' in x)
              return (
                <div key={'g' + x.g} role="row" aria-rowindex={l + 2} className="absolute left-0 flex w-full items-center border-b border-linha bg-papel" style={{ top: y, height: ALT }}>
                  <button
                    type="button"
                    role="gridcell"
                    aria-expanded={!fechados.has(x.g)}
                    onClick={() => poeFechados(f => new Set(f.has(x.g) ? [...f].filter(g => g !== x.g) : [...f, x.g]))}
                    className="sticky left-0 flex h-full max-w-[min(100vw,900px)] items-center gap-2 px-3 text-left font-bold"
                  >
                    {fechados.has(x.g) ? <ChevronRight size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
                    <span className="truncate">{x.g || 'Sem grupo'}</span>
                    <span className="font-normal text-ink2">{x.n}</span>
                  </button>
                </div>
              )
            const id = p.linhas[x.i]!.id
            const nela = !!faixa && l >= faixa.l1 && l <= faixa.l2
            return (
              <LinhaGrade
                key={id}
                m={m}
                b={p.id}
                i={x.i}
                l={l}
                y={y}
                C={C}
                W={larguras.join(',')}
                cresce={cresce}
                c1={nela ? faixa.c1 : -1}
                c2={nela ? faixa.c2 : -1}
                foco={sel?.l === l ? sel.c : -1}
                edita={edita?.id === id ? edita.c : null}
                s={edita?.id === id ? edita.s : ''}
                id={id}
                h={agir}
              />
            )
          })}
          <div className="absolute left-0 flex w-full" style={{ top: ALT + itens.length * ALT, height: ALT }}>
            <button type="button" onClick={() => nova()} className="sticky left-0 flex h-full items-center gap-2 px-4 font-semibold text-tinta hover:underline">
              <Plus size={18} aria-hidden /> Nova linha
            </button>
          </div>
          {Object.keys(totais).length > 0 && (
            <div role="row" className="sticky z-20 flex border-t border-linha bg-solido font-semibold" style={{ bottom: 0, height: ALT, marginTop: (itens.length + 1) * ALT }}>
              <span className="sticky left-0 z-20 flex-none bg-solido" style={{ width: CALHA }} />
              {C.map((c, k) => (
                <button key={c.id} type="button" role="gridcell" aria-label={`Total de ${c.nome}: ${verTotal(c) || 'nenhum'}. Mudar`} onClick={() => abrirTotal(c.id)} className={`flex flex-none items-center bg-solido px-3 hover:bg-forte ${k ? '' : 'md:sticky md:left-12'} ${k ? 'justify-end text-right' : ''}`} style={tam(k)}>
                  <span className="truncate tabular-nums">{verTotal(c)}</span>
                </button>
              ))}
              {cresce >= 0 && <span className="w-14 flex-none" />}
            </div>
          )}
        </div>
      </div>
      {escolhe && naEscolha && colEscolha && (colEscolha.tipo === 'relacao' ? <Ligar c={colEscolha} linha={naEscolha} aoFechar={() => (poeEscolhe(null), volta())} /> : <Opcoes b={p.base} c={colEscolha} linha={naEscolha} aoFechar={() => (poeEscolhe(null), volta())} />)}
    </>
  )
}

interface PropsLinha {
  m: Motor
  b: string
  i: number
  l: number
  y: number
  C: Coluna[]
  W: string
  cresce: number
  c1: number
  c2: number
  foco: number
  edita: string | null
  s: string
  id: string
  h: React.RefObject<Agir>
}
// Copiar e colar saem do texto sob o cursor, não da tabela: só não vale dentro de um campo aberto
const noCampo = (t: EventTarget) => t instanceof Element && !!t.closest('input, textarea, select, [contenteditable=true]')
interface Agir {
  muda: (s: string) => void
  fecha: (guarda: boolean, dl?: number, dc?: number) => void
  abrir: (id: string) => void
  toca: (l: number, c: number, e: React.MouseEvent) => void
}
const LinhaGrade = memo(
  function LinhaGrade({ m, b, i, l, y, C, W, cresce, c1, c2, foco, edita, s, id, h }: PropsLinha) {
    const larg = W.split(',').map(Number)
    return (
      <div role="row" aria-rowindex={l + 2} className="group absolute left-0 flex w-full after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:z-11 after:h-px after:bg-linha" style={{ top: y, height: ALT }}>
        <button type="button" tabIndex={-1} aria-label={`Abrir linha ${l + 1}`} onClick={() => h.current.abrir(id)} className="sticky left-0 z-10 grid flex-none place-items-center bg-papel text-ink2 hover:text-tinta" style={{ width: CALHA }}>
          <Maximize2 size={16} aria-hidden />
        </button>
        {C.map((c, k) => {
          const dentro = k >= c1 && k <= c2 && c1 >= 0
          return (
            <div
              key={c.id}
              role="gridcell"
              aria-colindex={k + 1}
              aria-selected={dentro}
              onClick={e => edita !== c.id && h.current.toca(l, k, e)}
              className={`flex flex-none items-center overflow-hidden ${edita === c.id ? '' : 'px-3'} ${k ? '' : 'md:sticky md:left-12 md:z-5'} ${dentro && !(foco === k && c1 === c2) ? 'bg-solido' : 'bg-papel'} ${foco === k ? 'outline-2 -outline-offset-2 outline-acento' : ''} ${c.tipo === 'caixa' ? 'justify-center' : aDireita(m.valor(b, i, c.id), c) ? 'justify-end tabular-nums' : ''}`}
              style={k === cresce ? { flex: `1 0 ${larg[k]}px` } : { width: larg[k] }}
            >
              {edita === c.id ? (
                <input
                  autoFocus
                  aria-label={c.nome}
                  type={c.tipo === 'data' ? 'date' : 'text'}
                  inputMode={c.tipo === 'numero' || c.tipo === 'moeda' ? 'decimal' : c.tipo === 'link' ? 'url' : undefined}
                  value={s}
                  onChange={e => h.current.muda(e.target.value)}
                  onBlur={() => h.current.fecha(true)}
                  onKeyDown={e => {
                    if (e.nativeEvent.isComposing) return
                    if (e.key === 'Enter') e.preventDefault(), h.current.fecha(true, e.shiftKey ? -1 : 1)
                    else if (e.key === 'Tab') e.preventDefault(), h.current.fecha(true, 0, e.shiftKey ? -1 : 1)
                    else if (e.key === 'Escape') e.preventDefault(), e.stopPropagation(), h.current.fecha(false)
                  }}
                  className="h-full w-full bg-papel px-3 outline-none"
                />
              ) : (
                <Mostra m={m} b={b} i={i} c={c} />
              )}
            </div>
          )
        })}
        {/* O lugar do botão de nova coluna, para o que cresce ficar alinhado com o cabeçalho */}
        {cresce >= 0 && <span className="w-14 flex-none" />}
      </div>
    )
  },
  (a, z) => a.m === z.m && a.i === z.i && a.l === z.l && a.y === z.y && a.C === z.C && a.W === z.W && a.cresce === z.cresce && a.c1 === z.c1 && a.c2 === z.c2 && a.foco === z.foco && a.edita === z.edita && a.s === z.s && a.b === z.b && a.id === z.id,
)

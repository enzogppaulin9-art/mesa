import { CircleCheck, ClipboardPaste, CloudDownload, FileUp, Table2, TriangleAlert } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useHoje } from '../../app/aparelho'
import { aviso, fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { ir, trocar } from '../../app/rota'
import { useFechado } from '../../app/tranca'
import { ErroCopia, fotografar } from '../../dados/copia'
import type { Coluna, Modulo, Tipo } from '../../dados/esquema'
import { gravar, type Mudanca } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { deixar, ehPlanilha, lerPlanilhaMandada, lerRecado, MARCA_PLANILHA, pareceCopia } from '../../dados/recado'
import { useMotor, type Aberta } from '../../dados/useMotor'
import { lojaPaginas, useBases, usePaginas } from '../../dados/vivo'
import { mostrar, Motor } from '../../motor/base'
import { quantos } from '../../motor/texto'
import { lerCsv, textoDe } from '../../planilha/csv'
import { abaDeTabela, anexar, combinar, detectar, gravaveis, montar, type ColImp, type Lido, type Mapa, type Tab } from '../../planilha/importa'
import { ErroPlanilha, lerPartes, lerXlsx, type Aba } from '../../planilha/xlsx'
import { Botao, CARTAO, Lista, Nada } from '../../ui/ui'
import { COM_PLANILHAS, NOMES_MODULO } from '../nucleo/telas'
import { Trancado } from '../nucleo/Trancado'
import { abre, moduloDe, mover, nomeDe, ordemNova } from '../paginas/arvore'
import { grupos } from '../painel/grupos'
import { NOMES_TIPO } from '../planilhas/acoes'
import { usePonte } from '../sinc/Sincronia'
import { trazerMarkdown } from './markdown'

const MAX = 60 * 1024 * 1024
function espera(t?: string | null): string | null {
  try {
    if (t === undefined) return sessionStorage.getItem('planilha-chegou')
    if (t === null) sessionStorage.removeItem('planilha-chegou')
    else sessionStorage.setItem('planilha-chegou', t)
  } catch {}
  return null
}
interface Planilhas {
  arquivo: string
  lido: Lido
}

/** Traz planilhas do Excel, do Google Planilhas e CSV, e textos em Markdown, com prévia antes de guardar */
export function Importar({ arg }: { arg: string }) {
  const [x, poe] = useState<Planilhas | null>(null)
  const [lendo, poeLendo] = useState(false)
  const [erro, poeErro] = useState('')
  // De dentro de Dinheiro ou de Músicas: a planilha fica lá
  const [no, poeNo] = useState<Modulo | undefined>(() => COM_PLANILHAS.find(m => arg === 'no-' + m))
  const para = arg.startsWith('para-') ? arg.slice(5) : undefined
  const pai = arg.startsWith('em-') ? arg.slice(3) : undefined

  const mostra = (nome: string, abas: Aba[]) => {
    const lido = detectar(abas)
    if (!lido.tabelas.length) throw new ErroPlanilha('Não achei nenhuma tabela neste arquivo. Ela precisa de uma linha com os nomes das colunas.')
    poe({ arquivo: nome, lido })
  }
  /** A que veio do Google Drive, pelo caderno online */
  const daNuvem = (s: string) => {
    poeErro('')
    try {
      const x = lerPlanilhaMandada(s)
      const nome = x.n.replace(/\.(xlsx|xlsm|csv|tsv)$/i, '').trim().slice(0, 200) || 'Planilha'
      const F = new Map(Object.entries(x.f ?? {}).map(([k, v]) => [k.toLowerCase(), v]))
      mostra(nome, x.csv !== undefined ? [abaDeTabela(nome.slice(0, 80), lerCsv(x.csv))] : lerPartes(k => F.get(k.toLowerCase())))
      poeNo(COM_PLANILHAS.find(m => m === x.d))
      espera(s)
    } catch (e) {
      if (!(e instanceof ErroPlanilha)) console.error(e)
      espera(null)
      poeErro(e instanceof ErroPlanilha ? e.message : 'Não consegui ler esta planilha.')
    }
  }
  const abrir = async (A: File[]) => {
    if (!A.length) return
    poeErro('')
    poeLendo(true)
    try {
      const md = no ? [] : A.filter(f => /\.(md|markdown|txt)$/i.test(f.name) || f.type === 'text/markdown')
      if (md.length && !para) {
        const r = await trazerMarkdown(await Promise.all(md.map(async f => ({ nome: f.name, texto: textoDe(new Uint8Array(await f.arrayBuffer())) }))), pai)
        aviso(`${quantos(md.length, 'página trazida', 'páginas trazidas')}.`, 'Desfazer', r.desfazer)
        trocar(md.length > 1 ? (pai ? abre(pai) : 'paginas') : abre(r.abrir))
        return
      }
      const f = A.find(f => /\.(xlsx|xlsm|csv|tsv)$/i.test(f.name)) ?? A[0]!
      if (/\.(xls|ods)$/i.test(f.name)) throw new ErroPlanilha('Este formato é antigo. Abra o arquivo no Google Planilhas e baixe como .xlsx.')
      if (f.size > MAX) throw new ErroPlanilha('Este arquivo passa de 60 MB. Divida em partes menores.')
      const b = new Uint8Array(await f.arrayBuffer())
      // Um backup da Mesa também entra por aqui
      const copia = para ? null : pareceCopia(b)
      if (copia) {
        deixar(copia)
        return trocar('receber')
      }
      const nome = f.name.replace(/\.\w+$/, '').trim() || 'Planilha'
      mostra(nome, b[0] === 0x50 && b[1] === 0x4b ? lerXlsx(b) : [abaDeTabela(nome.slice(0, 80), lerCsv(textoDe(b)))])
    } catch (e) {
      if (!(e instanceof ErroPlanilha)) console.error(e)
      poeErro(e instanceof ErroPlanilha ? e.message : 'Não consegui ler este arquivo. Confira se ele abre no Excel ou no Google Planilhas.')
    } finally {
      poeLendo(false)
    }
  }
  const colar = (s: string) => {
    if (ehPlanilha(s)) return daNuvem(s)
    try {
      deixar(lerRecado(s))
      trocar('receber')
    } catch (e) {
      poeErro(e instanceof ErroCopia ? e.message : 'Não consegui ler o que foi colado.')
    }
  }
  const [aMao, poeAMao] = useState(false)
  // A mesma planilha não é lida duas vezes quando o endereço muda
  const veio = useRef('')
  const fechada = useFechado(no)
  // A planilha sai do endereço na hora e não fica no histórico. Se a página recarregar antes de guardar, ela volta
  useEffect(() => {
    const t = arg.startsWith(MARCA_PLANILHA) ? arg : espera()
    if (arg.startsWith(MARCA_PLANILHA)) history.replaceState(null, '', '#/importar')
    if (!t || para || pai || t === veio.current) return
    veio.current = t
    daNuvem(t)
  }, [arg])
  // Sair da tela sem guardar é desistir
  useEffect(() => () => void espera(null), [])
  // Arquivo que chegou pelo "Compartilhar" do celular
  useEffect(() => {
    if (arg !== 'recebido') return
    ;(async () => {
      const c = await caches.open('recebido')
      const A = await Promise.all((await c.keys()).map(async k => {
        const r = (await c.match(k))!
        return new File([await r.blob()], decodeURIComponent(r.headers.get('x-nome') ?? 'arquivo'))
      }))
      await caches.delete('recebido')
      if (A.length) abrir(A)
    })().catch(console.error)
  }, [arg])

  // Com o PIN fechado, a planilha entraria às claras: primeiro ele
  if (fechada) return <Trancado nome={NOMES_MODULO[no!]} />
  return (
    <>
      <Cabeca titulo={para ? 'Trazer linhas' : no ? `Planilha em ${NOMES_MODULO[no]}` : 'Importar'} sobre={x ? x.arquivo : undefined} />
      {!x ? (
        <div className="max-w-2xl">
          <label
            onDragOver={e => e.preventDefault()}
            onDrop={e => {
              e.preventDefault()
              abrir([...e.dataTransfer.files])
            }}
            className="flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-ink2 bg-suave p-6 text-center hover:bg-forte has-focus-visible:outline-3 has-focus-visible:outline-tinta"
          >
            <FileUp size={30} aria-hidden className="text-tinta" />
            <span className="text-lg font-bold">{lendo ? 'Lendo o arquivo…' : 'Escolher arquivo'}</span>
            <span className="text-ink2">{para ? '.xlsx ou .csv' : no ? 'Uma planilha que você já baixou: .xlsx ou .csv' : '.xlsx, .csv ou .md'}</span>
            <input type="file" className="sr-only" multiple={!para} disabled={lendo} onChange={e => (abrir([...(e.target.files ?? [])]), (e.target.value = ''))} />
          </label>
          {erro && (
            <p role="alert" className="mt-4 font-semibold text-alerta">
              {erro}
            </p>
          )}
          {!para && <DoGoogle no={no} />}
          {no && <DaMesa m={no} />}
          {!para && (
            <>
              <h2 className="mt-7 mb-1 text-xl font-bold">Colar</h2>
              <p>Copiou algo que o Claude ou o Caderno preparou para a Mesa? Traga por aqui.</p>
              {aMao ? (
                <textarea
                  autoFocus
                  rows={3}
                  value=""
                  aria-label="Cole aqui"
                  placeholder="Segure o dedo aqui e toque em Colar"
                  className="mt-3 w-full rounded-xl border border-ink2 bg-fundo p-3"
                  onChange={e => colar(e.target.value)}
                />
              ) : (
                <Botao
                  className="mt-3"
                  onClick={async () => {
                    poeErro('')
                    const s = await navigator.clipboard?.readText?.().catch(() => null)
                    // Sem permissão para ler o que foi copiado, a pessoa cola com o dedo
                    if (!s) return poeAMao(true)
                    colar(s)
                  }}
                >
                  <ClipboardPaste size={18} aria-hidden /> Colar
                </Botao>
              )}
            </>
          )}
        </div>
      ) : para ? (
        <Juntar x={x} para={para} volta={() => poe(null)} />
      ) : (
        <Conferir x={x} pai={pai} no={no} volta={() => (espera(null), poe(null))} />
      )}
    </>
  )
}

/** O Google Drive só abre dentro do claude.ai: o caderno online escolhe a planilha e a manda para cá */
function DoGoogle({ no }: { no?: Modulo }) {
  const p = usePonte()
  if (p === undefined) return null
  return (
    <>
      <h2 className="mt-7 mb-1 text-xl font-bold">Do Google Drive</h2>
      {p?.url && (
        <>
          <p>O caderno online abre com a lista das suas planilhas. Toque em uma, depois em “Abrir na Mesa”, e ela chega aqui. Precisa de internet.</p>
          <a href={`${p.url}#mesa-planilha${no ? '-' + no : ''}`} target="_blank" rel="noopener" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-acento px-4 font-semibold text-sobre">
            <CloudDownload size={18} aria-hidden /> Escolher no Google Drive
          </a>
        </>
      )}
      <p className={p?.url ? 'mt-3 text-[15px] text-ink2' : ''}>{p?.url ? 'Outro jeito, no' : 'No'} app Google Planilhas: abra a planilha, toque nos três pontos, Compartilhar e exportar, Enviar uma cópia, Excel, e escolha a Mesa. No computador: Arquivo, Fazer download, Microsoft Excel (.xlsx).</p>
    </>
  )
}
/** Uma que já está em Páginas também pode passar para dentro do módulo */
function DaMesa({ m }: { m: Modulo }) {
  const P = usePaginas()
  const B = useBases()
  const G = useMemo(() => (P && B ? grupos(P, B, {}) : []), [P, B])
  if (!G.length) return null
  return (
    <>
      <h2 className="mt-7 mb-1 text-xl font-bold">Já está na Mesa</h2>
      <p>Toque em uma para levar para {NOMES_MODULO[m]}. No Painel, ela continua onde está.</p>
      <Lista
        className={CARTAO + ' mt-3'}
        L={G}
        passo={12}
        item={g => (
          <li key={g.id} className="border-b border-linha last:border-0">
            <button
              type="button"
              className="flex min-h-12 w-full items-center gap-2.5 py-1.5 text-left"
              onClick={async () => {
                try {
                  const volta = await mover(g.id, undefined, m)
                  aviso(`Agora está em ${NOMES_MODULO[m]}.`, 'Desfazer', volta)
                  trocar(m + '/planilhas')
                } catch (e) {
                  console.error(e)
                  aviso('Não consegui levar. Nada mudou.')
                }
              }}
            >
              <Table2 size={19} aria-hidden className="flex-none text-tinta" />
              <span className="min-w-0 wrap-anywhere">{g.nome}</span>
            </button>
          </li>
        )}
      />
    </>
  )
}

/** Antes de guardar: o que entra, com que tipo, e a conferência das contas */
function Conferir({ x, pai, no, volta }: { x: Planilhas; pai?: string; no?: Modulo; volta: () => void }) {
  const hoje = useHoje()
  const [T, poeT] = useState(x.lido.tabelas)
  const [N, poeN] = useState(x.lido.notas)
  const [nome, poeNome] = useState(x.arquivo)
  const [guardando, poeG] = useState(false)
  const lido = useMemo<Lido>(() => ({ ...x.lido, tabelas: T, notas: N }), [T, N])
  const atual = useDeferredValue(lido)
  const pronto = useMemo(() => montar(atual, hoje), [atual, hoje])
  const c = pronto.conferencia
  const muda = (t: Tab, y: Partial<Tab>) => poeT(T.map(z => (z.id === t.id ? { ...z, ...y } : z)))
  const mudaC = (t: Tab, k: ColImp, y: Partial<ColImp>) => muda(t, { colunas: t.colunas.map(z => (z.id === k.id ? { ...z, ...y } : z)) })
  const saldos = T.filter(t => t.usa).flatMap(t => t.colunas.filter(k => k.saldo && k.usa).map(k => ({ t, k })))
  const motor = useMemo(() => new Motor(new Map(pronto.planilhas.map(p => [p.id, p])), hoje), [pronto])
  const guardar = async () => {
    poeG(true)
    try {
      await fotografar('antes')
      const g = gravaveis(lido, montar(lido, hoje), nome.trim() || x.arquivo, ordemNova(lojaPaginas.dados, pai))
      const modulo = no ?? moduloDe(pai)
      const M = pai || modulo ? g.M.map(m => (m.tabela === 'paginas' && m.campos ? { ...m, campos: { ...m.campos, pai: m.campos.pai ?? pai, modulo } } : m)) : g.M
      const desfaz = await gravar(M)
      aviso(`${quantos(pronto.linhas, 'linha importada', 'linhas importadas')}.`, 'Desfazer', async () => {
        await desfaz()
        ir(modulo ? modulo + '/planilhas' : 'paginas')
      })
      trocar(no ? no + '/planilhas' : abre(g.abrir))
    } catch (e) {
      console.error(e)
      aviso('Não consegui importar. Nada foi mudado.')
      poeG(false)
    }
  }
  return (
    <div className="max-w-3xl">
      <label className="block">
        <span className="mb-1 block text-[15px] font-semibold">Nome</span>
        <input className="campo" value={nome} maxLength={200} onChange={e => poeNome(e.target.value)} />
      </label>
      <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-3">
        {T.map(t => {
          const p = pronto.planilhas.find(p => p.id === t.id)
          return (
            <li key={t.id} className="rounded-2xl border border-linha p-4">
              <label className="flex min-h-9 items-center gap-3">
                <input type="checkbox" className="size-6 flex-none accent-(--acento)" checked={t.usa} onChange={e => muda(t, { usa: e.target.checked })} />
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold wrap-anywhere">{t.nome}</span>
                  <span className="block text-[15px] text-ink2">
                    {quantos(t.linhas.length, 'linha', 'linhas')} e {quantos(t.colunas.filter(k => k.usa).length, 'coluna', 'colunas')}
                    {t.aba !== t.nome && `, da aba ${t.aba}`}
                    {t.grupos.size > 0 && '. Os títulos no meio viram grupos'}
                    {t.total !== undefined && '. A última linha vira o total'}
                  </span>
                </span>
              </label>
              {t.usa && (
                <>
                  {p && (
                    <Previa
                      C={p.base.colunas}
                      n={Math.min(5, p.linhas.length)}
                      cel={(i, k) => mostrar(motor.valor(p.id, i, k.id), k)}
                    />
                  )}
                  <details className="mt-1">
                    <summary className="flex min-h-11 items-center font-semibold text-tinta">Nomes e tipos das colunas</summary>
                    <label className="mb-3 block">
                      <span className="mb-1 block text-[15px] font-semibold">Nome desta planilha</span>
                      <input className="campo" value={t.nome} maxLength={120} onChange={e => muda(t, { nome: e.target.value })} />
                    </label>
                    <ul className="grid gap-2">
                      {t.colunas.map(k => (
                        <li key={k.id} className="grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2">
                          <input type="checkbox" className="size-6 accent-(--acento)" aria-label={`Trazer ${k.nome}`} checked={k.usa} disabled={k.usa && t.colunas.filter(z => z.usa).length === 1} onChange={e => mudaC(t, k, { usa: e.target.checked })} />
                          <input className="campo" aria-label="Nome da coluna" value={k.nome} maxLength={120} disabled={!k.usa} onChange={e => mudaC(t, k, { nome: e.target.value.replace(/[[\]]/g, '') })} />
                          <select className="campo" aria-label={`Tipo de ${k.nome}`} value={k.tipo} disabled={!k.usa} onChange={e => mudaC(t, k, { tipo: e.target.value as Tipo, ...(['escolha', 'varias'].includes(e.target.value) ? { opcoes: k.opcoes ?? [] } : {}) })}>
                            {(Object.keys(NOMES_TIPO) as Tipo[]).filter(z => !['relacao', 'resumo'].includes(z) && (z !== 'formula' || k.formulas > 0 || k.saldo)).map(z => (
                              <option key={z} value={z}>
                                {NOMES_TIPO[z]}
                              </option>
                            ))}
                          </select>
                        </li>
                      ))}
                    </ul>
                  </details>
                </>
              )}
            </li>
          )
        })}
        {N.map(n => (
          <li key={n.aba} className="rounded-2xl border border-linha p-4">
            <label className="flex min-h-9 items-center gap-3">
              <input type="checkbox" className="size-6 flex-none accent-(--acento)" checked={n.usa} onChange={e => poeN(N.map(z => (z.aba === n.aba ? { ...z, usa: e.target.checked } : z)))} />
              <span className="min-w-0">
                <span className="block text-lg font-bold">Textos soltos de {n.aba}</span>
                <span className="block text-[15px] text-ink2">Viram uma página. Começa com “{n.blocos[0]![0]!.slice(0, 70)}”</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {(c.formulas > 0 || c.valores.length > 0) && (
        <Recado ok={!c.diferentes.length && !c.valores.length} titulo={c.formulas ? `${c.iguais.toLocaleString('pt-BR')} de ${quantos(c.formulas, 'fórmula deu', 'fórmulas deram')} o mesmo resultado do arquivo` : 'Fórmulas que viram valores'}>
          {c.dia > 0 && <p>{quantos(c.dia, 'conta depende', 'contas dependem')} do dia de hoje e já {c.dia === 1 ? 'está atualizada' : 'estão atualizadas'}.</p>}
          {c.diferentes.length > 0 && (
            <ul className="list-disc pl-5">
              {c.diferentes.slice(0, 6).map((d, i) => (
                <li key={i}>
                  {d.tab}, linha {d.linha}, {d.coluna}: era {d.tinha || 'vazio'}, deu {d.deu || 'vazio'}
                </li>
              ))}
              {c.diferentes.length > 6 && <li>e mais {c.diferentes.length - 6}</li>}
            </ul>
          )}
          {c.valores.length > 0 && (
            <ul className="list-disc pl-5">
              {c.valores.map((v, i) => (
                <li key={i}>
                  {v.tab}, {v.coluna}: {quantos(v.quantas, 'fórmula fica', 'fórmulas ficam')} só com o valor atual, porque {v.porque}
                </li>
              ))}
            </ul>
          )}
        </Recado>
      )}
      {saldos.map(({ t, k }) => (
        <Recado key={k.id} ok={!k.saldo!.fora.length || k.tipo !== 'formula'} titulo={`${k.nome} é uma soma feita à mão`}>
          <p>{k.tipo === 'formula' ? `A Mesa passa a calcular sozinha, somando ${t.colunas.find(z => z.id === k.saldo!.de)?.nome} linha por linha.` : 'Vai entrar como está escrito no arquivo.'}</p>
          {k.tipo === 'formula' && k.saldo!.fora.map(f => (
            <p key={f.linha} className="mt-1">
              Na linha {f.linha + 1} do arquivo, o saldo mudou {f.tinha.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}, mas o valor escrito é {f.daria.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}. Confira depois qual dos dois está certo.
            </p>
          ))}
          <Botao className="mt-2 bg-papel!" onClick={() => mudaC(t, k, k.tipo === 'formula' ? { tipo: t.colunas.find(z => z.id === k.saldo!.de)!.tipo, fmt: undefined } : { tipo: 'formula', fmt: 'moeda' })}>
            {k.tipo === 'formula' ? 'Manter como está no arquivo' : 'Calcular sozinha'}
          </Botao>
        </Recado>
      ))}
      <Perdidos L={c.perdidos.map(p => ({ onde: `${p.tab}, ${p.coluna}`, quantos: p.quantos }))} />
      <Pe volta={volta} guardando={guardando} pode={pronto.planilhas.length + N.filter(n => n.usa).length > 0} texto={pronto.linhas ? `Importar ${quantos(pronto.linhas, 'linha', 'linhas')}` : 'Importar'} faz={guardar} />
    </div>
  )
}

/** Acrescenta as linhas de um arquivo a uma planilha que já existe */
function Juntar({ x, para, volta }: { x: Planilhas; para: string; volta: () => void }) {
  const P = usePaginas()
  const a = useMotor(para)
  if (!a || a.vindo) return P && !P.get(para) ? <Nada>A planilha foi apagada.</Nada> : null
  return <JuntarEm x={x} a={a} volta={volta} />
}
function JuntarEm({ x, a, volta }: { x: Planilhas; a: Aberta; volta: () => void }) {
  const T = x.lido.tabelas
  const b = a.p.base
  const [t, poeT] = useState(() => [...T].sort((p, q) => iguais(q, b.colunas) - iguais(p, b.colunas))[0]!)
  const [mapa, poeMapa] = useState<Mapa>(() => combinar(t, b.colunas))
  const [pula, poePula] = useState(true)
  const [guardando, poeG] = useState(false)
  const r = useMemo(() => anexar(x.lido, t, b.colunas, mapa, a.p.linhas, pula), [t, mapa, pula, a.p])
  const m = useMemo(() => new Motor(new Map([...a.motor.P, [b.id, { ...a.p, base: { ...b, colunas: r.colunas }, linhas: r.linhas.slice(0, 5).map((v, i) => ({ id: 'n' + i, base: b.id, ordem: i, v, criado: 0, mod: 0 })) }]]), a.motor.hoje), [r])
  const livres = b.colunas.filter(c => !['formula', 'resumo', 'relacao'].includes(c.tipo))
  const usadas = r.colunas.filter(c => Object.values(mapa).includes(c.id) || !b.colunas.some(k => k.id === c.id))
  const guardar = async () => {
    poeG(true)
    let ordem = a.p.linhas.at(-1)?.ordem ?? -1
    const ok = await fazer(
      fotografar('antes').then(() =>
        gravar([
          ...(JSON.stringify(r.colunas) !== JSON.stringify(b.colunas) ? [{ tabela: 'bases', id: b.id, campos: { colunas: r.colunas } } as Mudanca] : []),
          ...r.linhas.map(v => ({ tabela: 'linhas', id: novoId(), campos: { base: b.id, ordem: ++ordem, v } }) as Mudanca),
        ]),
      ),
      `${quantos(r.linhas.length, 'linha trazida', 'linhas trazidas')}.`,
    )
    if (ok) trocar(abre(b.id))
    else poeG(false)
  }
  return (
    <div className="max-w-3xl">
      <p className="mb-4 wrap-anywhere">
        As linhas entram no fim de <b>{nomeDe(a.p)}</b>. O que já está lá não muda.
      </p>
      {T.length > 1 && (
        <label className="mb-4 block">
          <span className="mb-1 block text-[15px] font-semibold">Tabela do arquivo</span>
          <select
            className="campo"
            value={t.id}
            onChange={e => {
              const n = T.find(z => z.id === e.target.value)!
              poeT(n)
              poeMapa(combinar(n, b.colunas))
            }}
          >
            {T.map(z => (
              <option key={z.id} value={z.id}>
                {z.nome} ({z.linhas.length})
              </option>
            ))}
          </select>
        </label>
      )}
      <h2 className="mb-2 text-xl font-bold">Para onde vai cada coluna</h2>
      <ul className="grid gap-2">
        {t.colunas.map(k => (
          <li key={k.id} className="grid grid-cols-2 items-center gap-3">
            <span className="min-w-0">
              <span className="block truncate font-semibold">{k.nome}</span>
              <span className="block truncate text-[14.5px] text-ink2">{k.exemplos.join(' · ') || 'vazia'}</span>
            </span>
            <select className="campo" aria-label={`Destino de ${k.nome}`} value={mapa[k.id] ?? ''} onChange={e => poeMapa({ ...Object.fromEntries(Object.entries(mapa).map(([i, v]) => [i, v === e.target.value && v !== 'nova' ? '' : v])), [k.id]: e.target.value })}>
              <option value="">Não trazer</option>
              {livres.map(c => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
              <option value="nova">Criar coluna nova</option>
            </select>
          </li>
        ))}
      </ul>
      <label className="mt-4 flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-6 accent-(--acento)" checked={pula} onChange={e => poePula(e.target.checked)} />
        Pular linhas iguais às que já existem{r.iguais > 0 && ` (${r.iguais})`}
      </label>
      {r.linhas.length > 0 && usadas.length > 0 && <Previa C={usadas} n={Math.min(5, r.linhas.length)} cel={(i, c) => mostrar(m.valor(b.id, i, c.id), c)} />}
      <Perdidos L={r.perdidos.map(p => ({ onde: p.coluna, quantos: p.quantos }))} />
      <Pe volta={volta} guardando={guardando} pode={r.linhas.length > 0} texto={r.linhas.length ? `Trazer ${quantos(r.linhas.length, 'linha', 'linhas')}` : 'Nada novo para trazer'} faz={guardar} />
    </div>
  )
}
const iguais = (t: Tab, C: Coluna[]) => Object.values(combinar(t, C)).filter(v => v && v !== 'nova').length

function Previa({ C, n, cel }: { C: Coluna[]; n: number; cel: (i: number, c: Coluna) => string }) {
  return (
    <div tabIndex={0} role="region" aria-label="Prévia" className="mt-3 overflow-x-auto rounded-xl border border-linha">
      <table className="text-left text-[15px]">
        <thead className="bg-suave">
          <tr>
            {C.map(c => (
              <th key={c.id} className="max-w-[240px] truncate px-3 py-2 font-semibold whitespace-nowrap">
                {c.nome}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: n }, (_, i) => (
            <tr key={i} className="border-t border-linha">
              {C.map(c => (
                <td key={c.id} className="max-w-[240px] truncate px-3 py-2 whitespace-nowrap">
                  {cel(i, c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
const Recado = ({ ok, titulo, children }: { ok: boolean; titulo: string; children: ReactNode }) => (
  <section className="mt-4 flex gap-3 rounded-2xl bg-suave p-4">
    {ok ? <CircleCheck size={22} aria-hidden className="mt-0.5 flex-none text-(--m1)" /> : <TriangleAlert size={22} aria-hidden className="mt-0.5 flex-none text-(--m5)" />}
    <div className="min-w-0 wrap-anywhere">
      <h2 className="font-sans text-[16.5px] font-bold">{titulo}</h2>
      {children}
    </div>
  </section>
)
const Perdidos = ({ L }: { L: { onde: string; quantos: number }[] }) =>
  L.length ? (
    <Recado ok={false} titulo="Alguns valores não servem para o tipo escolhido e ficam vazios">
      <ul className="list-disc pl-5">
        {L.map(p => (
          <li key={p.onde}>
            {p.onde}: {p.quantos}. Para manter, mude o tipo para Texto.
          </li>
        ))}
      </ul>
    </Recado>
  ) : null
const Pe = ({ volta, guardando, pode, texto, faz }: { volta: () => void; guardando: boolean; pode: boolean; texto: string; faz: () => void }) => (
  <footer className="mt-6 flex flex-wrap gap-2">
    <Botao jeito="cheio" disabled={guardando || !pode} onClick={faz}>
      {guardando ? 'Guardando…' : texto}
    </Botao>
    <Botao disabled={guardando} onClick={volta}>
      Escolher outro arquivo
    </Botao>
    <p className="w-full text-[15px] text-ink2">Antes de importar, a Mesa guarda uma cópia de tudo. Dá para voltar a ela em Ajustes.</p>
  </footer>
)

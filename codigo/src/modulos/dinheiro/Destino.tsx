import { ChevronDown } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { aviso, fazer } from '../../app/avisos'
import { useJa } from '../../app/ja'
import { ir } from '../../app/rota'
import { fechado, useFechado } from '../../app/tranca'
import { reais } from '../../dados/dinheiro'
import type { Coluna, Linha, Valor } from '../../dados/esquema'
import { useBases, usePaginas, useVisoes } from '../../dados/vivo'
import { Botao, Rotulo } from '../../ui/ui'
import { useAjuste, useLinhas, useOpcoes } from '../nucleo/ganchos'
import { garantir, poeAjuste } from '../nucleo/modulo'
import { abre, nomeDe } from '../paginas/arvore'
import { grupos, type AjustePainel, type Grupo } from '../painel/grupos'
import { categoriaDe } from './contas'
import { celulasPara, colunasDe, comSinal, LANCAMENTOS, nomeOpcao, opcaoDe, opcoesDaColuna, palpite, servem, type AjusteLancar, type DaPlanilha, type Lanc, type Papel } from './destino'
import { lancarEm, type Lancado } from './lancarEm'

/** Abre a planilha já na linha que acabou de entrar */
function mostraLinha(em: NonNullable<Lancado['em']>) {
  sessionStorage.setItem('linha', em.linha)
  ir(abre(em.base))
  dispatchEvent(new Event('mesa-linha'))
}
/** Guarda, diz onde ficou e deixa ver a linha ou desfazer. Sem planilha pedida, vale a de sempre */
export async function lancar(x: Lanc, pedida?: string): Promise<boolean> {
  try {
    const { volta, em } = await lancarEm(x, pedida)
    const escondida = em && fechado(em.modulo)
    const onde = !em || escondida ? 'Dinheiro' : em.nome.slice(0, 60) + (em.junto ? ' e em Lançamentos' : '')
    aviso(`${reais(x.centavos)} ${x.entra ? 'recebidos' : 'gastos'}, guardado em ${onde}.`, 'Desfazer', () => fazer(volta()), em && !escondida ? () => mostraLinha(em) : undefined)
    // A planilha que estiver na tela rola até a linha nova
    if (em) dispatchEvent(new CustomEvent('mesa-entrou', { detail: em }))
    return true
  } catch (e) {
    console.error(e)
    aviso('Não consegui guardar esta mudança. Tente de novo.')
    return false
  }
}

const VAZIO: AjusteLancar = {}
const SEM_PAINEL: AjustePainel = {}
const SEM: Linha[] = []
const nomeNo = (g: Grupo, i: number) => (g.abas.length > 1 ? `${g.nome}, ${nomeDe(g.abas[i])}` : g.nome)

/** Em qual planilha o valor entra, com as colunas dela. `em`: começa por esta */
export function useDestino(em?: string) {
  const P = usePaginas()
  const B = useBases()
  const painel = useAjuste('painel', SEM_PAINEL)
  const trancado = useFechado('dinheiro')
  const guardado = useAjuste<AjusteLancar>('lancar', VAZIO)
  const [aj = VAZIO, poeAj] = useJa(guardado, x => fazer(poeAjuste('lancar', x)))
  const [mao, troca] = useState(em)
  const padrao = aj.padrao
  const G = useMemo(() => {
    const no = [{ id: LANCAMENTOS, nome: 'Lançamentos' }]
    const com: typeof no = []
    const outras: typeof no = []
    if (P && B && painel) {
      if (!trancado) for (const g of grupos(P, B, painel, 'dinheiro')) g.abas.forEach((p, i) => no.push({ id: p.id, nome: nomeNo(g, i) }))
      // Com o PIN fechado, o nome dela não aparece
      else if (padrao && P.get(padrao)?.modulo === 'dinheiro' && !P.get(padrao)!.lixo) no.push({ id: padrao, nome: 'A de sempre, em Dinheiro' })
      for (const m of [undefined, 'musicas'] as const) for (const g of grupos(P, B, painel, m)) g.abas.forEach((p, i) => (palpite(B.get(p.id)!).valor === '+' ? outras : com).push({ id: p.id, nome: nomeNo(g, i) }))
    }
    return [
      { t: 'Dinheiro', L: no },
      { t: 'Outras com valores', L: com },
      { t: 'Outras planilhas', L: outras },
    ].filter(g => g.L.length)
  }, [P, B, painel, trancado, padrao])
  // No primeiro instante as planilhas ainda estão sendo lidas: vale o que foi pedido
  const pronto = !!(P && B && painel && guardado)
  const existe = (i?: string) => !!i && (!pronto || G.some(g => g.L.some(x => x.id === i)))
  const id = existe(mao) ? mao! : existe(padrao) ? padrao! : LANCAMENTOS
  const fora = id !== LANCAMENTOS
  const b = fora ? B?.get(id) : undefined
  const L = useLinhas(id) ?? SEM
  const por = useVisoes(id)?.find(v => v.jeito === 'tabela')?.por
  const cfg = aj.P?.[id]
  const m = useMemo(() => b && colunasDe(b, cfg, por), [b, cfg, por])
  const catL = useOpcoes(LANCAMENTOS, 'categoria')
  const formaL = useOpcoes(LANCAMENTOS, 'forma')
  const coluna = (p: Papel) => b?.colunas.find(c => c.id === m?.[p])
  const opcoes = (p: 'categoria' | 'forma') => (fora ? opcoesDaColuna(coluna(p), L) : p === 'categoria' ? catL : formaL)
  return {
    /** O que a pessoa escolheu agora; sem escolha, quem guarda usa a de sempre */
    pedida: existe(mao) ? mao : undefined,
    id,
    troca: (i: string) => troca(i),
    G,
    pronto,
    b,
    m,
    cfg,
    mudaCfg: (c: DaPlanilha) => poeAj({ ...aj, P: { ...aj.P, [id]: { ...cfg, ...c } } }),
    sempre: id === (existe(padrao) ? padrao : LANCAMENTOS),
    fazSempre: (sim: boolean) => poeAj({ ...aj, padrao: sim && fora ? id : undefined }),
    /** Dá para mostrar os nomes das colunas: a planilha não está atrás do PIN */
    aberta: !!b && !(trancado && P?.get(id)?.modulo === 'dinheiro'),
    sinal: !b || !m || comSinal(b, m, cfg, L),
    categorias: opcoes('categoria'),
    formas: opcoes('forma'),
    /** A categoria que combina com a descrição, nas opções desta planilha */
    palpiteCategoria(descricao: string) {
      const c = coluna('categoria')
      if (!fora) return categoriaDe(descricao, L, i => catL.some(o => o.id === i))
      if (!c || !m) return undefined
      const O = opcoes('categoria')
      return categoriaDe(descricao, L, i => c.tipo === 'texto' || O.some(o => o.id === i), m, i => {
        const nome = catL.find(o => o.id === i)?.nome
        const x = opcaoDe(c, nome)
        return c.tipo === 'texto' ? O.find(o => o.nome.toLowerCase() === nome?.toLowerCase())?.id : x
      })
    },
    /** "Pix" ou "Cartão" da frase, nas opções desta planilha */
    palpiteForma(nome?: string) {
      const c = coluna('forma')
      return c ? opcaoDe(c, nome) : undefined
    },
  }
}
export type DoDestino = ReturnType<typeof useDestino>

const diz = (c: Coluna, v: Valor) =>
  c.tipo === 'moeda' ? reais(v as number) : c.tipo === 'data' ? String(v).split('-').reverse().join('/') : c.tipo === 'escolha' ? (nomeOpcao(c, String(v)) ?? '') : typeof v === 'number' ? v.toLocaleString('pt-BR') : String(v)
const PERGUNTAS: [Papel, string, string][] = [
  ['descricao', 'Descrição', ''],
  ['valor', 'Valor', ''],
  ['entrou', 'O que você recebe', 'A mesma'],
  ['data', 'Dia', 'Nenhuma'],
  ['categoria', 'Categoria', 'Nenhuma'],
  ['forma', 'Forma', 'Nenhuma'],
]
const Marca = ({ sim, muda, children }: { sim: boolean; muda: (x: boolean) => void; children: string }) => (
  <label className="flex min-h-11 items-center gap-3">
    <input type="checkbox" className="size-6 flex-none accent-(--acento)" checked={sim} onChange={e => muda(e.target.checked)} />
    <span>{children}</span>
  </label>
)

/** A escolha da planilha e a linha como ela vai ficar, antes de guardar */
export function Destino({ d, x }: { d: DoDestino; x: Lanc }) {
  const [ajusta, poeAjusta] = useState(false)
  // Quem captura antes de abrir Dinheiro também vê as categorias e as formas
  useEffect(() => void garantir('dinheiro').catch(console.error), [])
  const { b, m, cfg } = d
  const linha = b && m ? celulasPara(b, m, x, d.sinal) : null
  const noValor = m && (x.entra && m.entrou ? m.entrou : m.valor)
  return (
    <div className="grid gap-3">
      <Rotulo t="Em qual planilha">
        <select className="campo" value={d.id} onChange={e => (d.troca(e.target.value), poeAjusta(false))}>
          {!d.pronto && <option value={d.id} />}
          {d.pronto && d.G.map(g => (
            <optgroup key={g.t} label={g.t}>
              {g.L.map(p => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Rotulo>
      {b && m && linha && d.aberta && (
        <div>
          <div role="group" aria-label="Como a linha vai ficar" className="flex flex-wrap gap-px overflow-hidden rounded-xl border border-linha bg-linha">
            {(linha.colunas ?? b.colunas)
              .filter(c => linha.v[c.id] !== undefined || c.id === m.descricao || c.id === noValor)
              .map(c => (
                <div key={b.colunas.some(k => k.id === c.id) ? c.id : c.nome} className="min-w-0 flex-[1_1_112px] bg-solido px-3 py-2">
                  <p className="text-[13.5px] text-ink2 wrap-anywhere">
                    {c.nome}
                    {!b.colunas.some(k => k.id === c.id) && ', coluna nova'}
                  </p>
                  <p className={`min-h-6 wrap-anywhere ${c.tipo === 'moeda' || c.tipo === 'numero' ? 'font-semibold tabular-nums' : ''}`}>{linha.v[c.id] !== undefined && !(c.id === noValor && !x.centavos) ? diz(c, linha.v[c.id]!) : ''}</p>
                </div>
              ))}
          </div>
          <Botao jeito="texto" aria-expanded={ajusta} className="-mb-2" onClick={() => poeAjusta(a => !a)}>
            {ajusta ? 'Fechar ajustes' : 'Ajustar esta planilha'} <ChevronDown size={18} aria-hidden className={`transition-transform ${ajusta ? 'rotate-180' : ''}`} />
          </Botao>
          {ajusta && (
            <div className="mt-3 grid gap-3">
              <p className="text-[15px] text-ink2">Em que coluna vai cada coisa. Fica guardado para esta planilha.</p>
              <div className="grid grid-cols-2 gap-3">
                {PERGUNTAS.map(([p, t, sem]) => (
                  <Rotulo key={p} t={t}>
                    <select className="campo" value={m[p]} onChange={e => d.mudaCfg({ c: { ...cfg?.c, [p]: e.target.value } })}>
                      {sem ? <option value="">{sem}</option> : <option value="+">Criar coluna {t}</option>}
                      {servem(b, p).map(c => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </Rotulo>
                ))}
              </div>
              <div>
                {!m.entrou && (
                  <Marca sim={d.sinal} muda={s => d.mudaCfg({ mais: !s })}>
                    Gasto entra com sinal de menos
                  </Marca>
                )}
                <Marca sim={!!cfg?.junto} muda={junto => d.mudaCfg({ junto: junto || undefined })}>
                  Contar também no mês, em Lançamentos
                </Marca>
              </div>
            </div>
          )}
        </div>
      )}
      {(d.b || !d.sempre) && (
        <Marca sim={d.sempre} muda={d.fazSempre}>
          Começar sempre por esta planilha
        </Marca>
      )}
    </div>
  )
}

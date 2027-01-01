import { bd } from '../../dados/banco'
import type { Modulo } from '../../dados/esquema'
import { gravar, type Desfazer, type Mudanca } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { garantir, leAjuste, linhasDe, novaLinhaDe } from '../nucleo/modulo'
import { categoriaDe } from './contas'
import { celulasPara, colunasDe, comSinal, LANCAMENTOS, nomeOpcao, ondeEntra, opcaoDe, type AjusteLancar, type Lanc } from './destino'

/** Planilha da pessoa que existe e não está na lixeira */
const viva = async (id?: string) => {
  if (!id || id === LANCAMENTOS) return undefined
  const [p, b] = await Promise.all([bd.paginas.get(id), bd.bases.get(id)])
  return p && b && !p.lixo && !b.lixo && !p.modelo ? { p, b } : undefined
}
export interface Lancado {
  volta: Desfazer
  /** Onde ficou. Sem isto, em Lançamentos */
  em?: { base: string; linha: string; nome: string; modulo?: Modulo; junto?: boolean }
}
/** Guarda um gasto ou um recebimento na planilha pedida; sem pedido, na que a pessoa deixou como a de sempre */
export async function lancarEm(x: Lanc, pedida?: string): Promise<Lancado> {
  const aj = (await leAjuste<AjusteLancar>('lancar')) ?? {}
  const alvo = pedida === LANCAMENTOS ? undefined : ((await viva(pedida)) ?? (pedida ? undefined : await viva(aj.padrao)))
  if (pedida && pedida !== LANCAMENTOS && !alvo) throw new Error('A planilha escolhida não existe mais')
  const cfg = alvo && aj.P?.[alvo.b.id]
  const M: Mudanca[] = []
  let em: Lancado['em']
  let categoria = x.categoria
  let forma = x.forma
  if (alvo) {
    const { b } = alvo
    const visao = (await bd.visoes.where('base').equals(b.id).toArray()).filter(v => !v.lixo && v.jeito === 'tabela').sort((a, b) => a.ordem - b.ordem || a.criado - b.criado)[0]
    const L = (await bd.linhas.where('[base+ordem]').between([b.id, -Infinity], [b.id, Infinity]).toArray()).filter(l => !l.lixo)
    const m = colunasDe(b, cfg, visao?.por)
    const { v, colunas } = celulasPara(b, m, x, comSinal(b, m, cfg, L))
    const { ordem, grupo } = ondeEntra(L, b, m, x.dia, visao?.por)
    if (grupo && visao?.por) v[visao.por] = grupo
    em = { base: b.id, linha: novoId(), nome: alvo.p.nome.trim() || 'Sem nome', modulo: alvo.p.modulo, junto: cfg?.junto }
    if (colunas) M.push({ tabela: 'bases', id: b.id, campos: { colunas } })
    M.push({ tabela: 'linhas', id: em.linha, campos: { base: b.id, ordem, v } })
    const nome = (p: 'categoria' | 'forma') => nomeOpcao(b.colunas.find(c => c.id === m[p]), x[p])
    categoria = nome('categoria')
    forma = nome('forma')
  }
  if (!alvo || cfg?.junto) {
    await garantir('dinheiro')
    const C = (await bd.bases.get(LANCAMENTOS))?.colunas ?? []
    const opcao = (id: string, x?: string) => {
      const c = C.find(c => c.id === id)
      return c && opcaoDe(c, x)
    }
    const igual = opcao('categoria', categoria) ?? (alvo ? categoriaDe(x.descricao, await linhasDe(LANCAMENTOS), id => !!opcao('categoria', id)) : undefined)
    M.push(novaLinhaDe(LANCAMENTOS, { data: x.dia, descricao: x.descricao.trim().slice(0, 300) || undefined, valor: x.entra ? x.centavos : -x.centavos, categoria: igual, forma: opcao('forma', forma) }))
  }
  return { volta: await gravar(M), em }
}

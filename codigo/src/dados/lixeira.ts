import { fechado } from '../app/tranca'
import { bd } from './banco'
import { colTitulo } from '../motor/base'
import { TABELAS, type Base, type Pagina, type Registro, type Tabela } from './esquema'
import { gravar, type Desfazer, type Mudanca } from './gravar'

export const DIAS_LIXO = 30
const SEM_TELA = ['bases', 'anexos', 'ajustes', 'conflitos', 'pedidos'] as const
type Visiveis = Exclude<Tabela, (typeof SEM_TELA)[number]>
export type NoLixo = { [T in Visiveis]: { tabela: T; o: Registro[T]; nome: string; que: string } }[Visiveis]

/** O que aparece na lixeira. Subpáginas que saíram junto com a de cima entram na conta dela */
export async function noLixo(): Promise<NoLixo[]> {
  const L = (await Promise.all(TABELAS.filter(t => !(SEM_TELA as readonly string[]).includes(t)).map(async t => (await bd.table(t).where('lixo').above(0).toArray()).map(o => ({ tabela: t, o, nome: '', que: '' }) as NoLixo)))).flat()
  const pag = new Map(L.flatMap(x => (x.tabela === 'paginas' ? [[x.o.id, x.o] as const] : [])))
  const topo = (p: Pagina): Pagina => {
    const q = p.pai ? pag.get(p.pai) : undefined
    return q && q.lixo === p.lixo ? topo(q) : p
  }
  const junto = new Map<string, number>()
  for (const p of pag.values()) {
    const t = topo(p)
    if (t !== p) junto.set(t.id, (junto.get(t.id) ?? 0) + 1)
  }
  const R = L.filter(x => x.tabela !== 'paginas' || topo(x.o) === x.o).sort((a, b) => b.o.lixo! - a.o.lixo!)
  const dona = new Map<string, { nome: string; base?: Base; modulo?: Pagina['modulo'] }>()
  for (const id of new Set(R.flatMap(x => (x.tabela === 'linhas' || x.tabela === 'visoes' ? [x.o.base] : []))))
  {
    const p = await bd.paginas.get(id)
    dona.set(id, { nome: p?.nome || 'Sem nome', base: await bd.bases.get(id), modulo: p?.modulo })
  }
  return R.map(x => {
    switch (x.tabela) {
      case 'tarefas':
        return { ...x, nome: x.o.titulo, que: 'Tarefa' }
      case 'entrada':
        return { ...x, nome: x.o.texto, que: { nota: 'Nota', ideia: 'Ideia', despesa: 'Gasto' }[x.o.tipo] }
      case 'paginas': {
        const n = junto.get(x.o.id)
        return { ...x, nome: x.o.nome || 'Sem nome', que: (x.o.tipo === 'planilha' ? 'Planilha' : 'Página') + (n ? ` com ${n} ${n === 1 ? 'página' : 'páginas'} dentro` : '') }
      }
      case 'visoes':
        return { ...x, nome: x.o.nome, que: `Visão de ${dona.get(x.o.base)!.nome}` }
      default: {
        const d = dona.get(x.o.base)!
        if (fechado(d.modulo)) return { ...x, nome: 'Trancado pelo PIN', que: `Linha de ${d.nome}` }
        const c = d.base && colTitulo(d.base)
        const v = (c && x.o.v[c.id]) ?? Object.values(x.o.v).find(v => typeof v === 'string' && v)
        const op = c?.opcoes?.find(o => o.id === v)?.nome
        return { ...x, nome: op ?? (v === undefined || Array.isArray(v) ? 'Linha' : String(v)), que: `Linha de ${d.nome}` }
      }
    }
  }) as NoLixo[]
}
/** A página e tudo que está abaixo dela */
export async function descendentes(id: string): Promise<Pagina[]> {
  const L: Pagina[] = []
  const anda = async (pai: string) => {
    for (const p of await bd.paginas.where('pai').equals(pai).toArray()) {
      if (L.some(x => x.id === p.id)) continue
      L.push(p)
      await anda(p.id)
    }
  }
  await anda(id)
  return L
}
export async function excluirPagina(id: string): Promise<Desfazer> {
  const lixo = Date.now()
  const L = [id, ...(await descendentes(id)).filter(p => !p.lixo).map(p => p.id)]
  return gravar(L.map(i => ({ tabela: 'paginas', id: i, campos: { lixo } })))
}
const semNada = (p: Pagina) => !p.texto?.trim() && ((p.blocos ?? []) as { type?: string; content?: unknown[]; children?: unknown[] }[]).every(b => b.type === 'paragraph' && !b.content?.length && !b.children?.length)
/** Planilhas de um quadro. Uma pasta de trabalho importada é uma página com as abas dentro: as anotações da aba vão com ela,
    e a página, que só existia para juntar as abas, vai quando fica vazia. O que a pessoa escreveu ou pôs ali não é tocado */
export async function excluirPlanilhas(ids: string[]): Promise<Desfazer> {
  const lixo = Date.now()
  const V = new Set<string>()
  const vai = async (id: string) => {
    V.add(id)
    for (const p of await descendentes(id)) if (!p.lixo) V.add(p.id)
  }
  const P = (await bd.paginas.bulkGet(ids)).filter((p): p is Pagina => !!p)
  for (const p of P) await vai(p.id)
  for (const pai of new Set(P.map(p => p.pai))) {
    const m = pai ? await bd.paginas.get(pai) : undefined
    if (!m || m.lixo || m.tipo !== 'texto') continue
    const F = (await bd.paginas.where('pai').equals(m.id).toArray()).filter(p => !p.lixo)
    const sobra = F.some(p => p.tipo === 'planilha' && !V.has(p.id))
    for (const p of F) if (p.tipo === 'texto' && /: notas$/.test(p.nome) && (!sobra || P.some(x => p.nome === `${x.nome}: notas`))) await vai(p.id)
    if (semNada(m) && F.every(p => V.has(p.id))) V.add(m.id)
  }
  return gravar([...V].map(id => ({ tabela: 'paginas', id, campos: { lixo } })))
}
export async function restaurarDoLixo(x: NoLixo): Promise<Desfazer> {
  if (x.tabela !== 'paginas') return gravar([{ tabela: x.tabela, id: x.o.id, campos: { lixo: undefined } } as Mudanca])
  const D = (await descendentes(x.o.id)).filter(p => p.lixo === x.o.lixo)
  const pai = x.o.pai ? await bd.paginas.get(x.o.pai) : undefined
  return gravar([
    // Se a página de cima não existe mais, esta volta para o começo da árvore
    { tabela: 'paginas', id: x.o.id, campos: { lixo: undefined, ...(x.o.pai && (!pai || pai.lixo) ? { pai: undefined } : {}) } },
    ...D.map(p => ({ tabela: 'paginas', id: p.id, campos: { lixo: undefined } }) as Mudanca),
  ])
}
/** Tira de vez, com tudo que só existia por causa do item: linhas, visões e arquivos */
export async function apagarDeVez(L: NoLixo[]): Promise<Desfazer> {
  const M: Mudanca[] = []
  for (const x of L) {
    if (x.tabela !== 'paginas') {
      M.push({ tabela: x.tabela, id: x.o.id, campos: null } as Mudanca)
      continue
    }
    for (const p of [x.o, ...(await descendentes(x.o.id)).filter(p => p.lixo)]) {
      M.push({ tabela: 'paginas', id: p.id, campos: null })
      if (p.tipo !== 'planilha') continue
      const linhas = (await bd.linhas.where('[base+ordem]').between([p.id, -Infinity], [p.id, Infinity]).primaryKeys()) as string[]
      const visoes = (await bd.visoes.where('base').equals(p.id).primaryKeys()) as string[]
      M.push({ tabela: 'bases', id: p.id, campos: null }, ...linhas.map(id => ({ tabela: 'linhas', id, campos: null }) as Mudanca), ...visoes.map(id => ({ tabela: 'visoes', id, campos: null }) as Mudanca))
    }
  }
  return gravar(M)
}
/** Roda ao abrir o app */
export async function limparLixo(agora = Date.now()) {
  const L = (await noLixo()).filter(x => x.o.lixo! < agora - DIAS_LIXO * 864e5)
  if (L.length) await apagarDeVez(L)
  return L.length
}

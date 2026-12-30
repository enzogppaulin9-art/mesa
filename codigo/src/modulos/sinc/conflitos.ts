import { useLiveQuery } from 'dexie-react-hooks'
import { fechado, useTranca } from '../../app/tranca'
import { bd } from '../../dados/banco'
import { abreCelula, cifrada } from '../../dados/cofre'
import { dataFalada, horaFalada } from '../../dados/datas'
import { reais } from '../../dados/dinheiro'
import type { Coluna, Conflito, Linha, Tabela, Valor } from '../../dados/esquema'
import { gravar, type Mudanca } from '../../dados/gravar'
import type { Materia } from '../../elo/caderno'
import { colTitulo } from '../../motor/base'
import { repeteFalado } from '../../motor/repete'
import { igual, valorDe, type Reg } from '../../sync/junta'

export interface Visto {
  c: Conflito
  nome: string
  onde: string
  /** O nome do campo que brigou */
  campo: string
  fica: string
  outro: string
  trancado?: boolean
  abre?: string
}
const CAMPO: Record<string, string> = { titulo: 'Título', detalhe: 'Detalhes', estado: 'Situação', vence: 'Dia', hora: 'Hora', repete: 'Repetição', mat: 'Matéria', meta: 'Meta', texto: 'Texto', centavos: 'Valor', recebido: 'Entrou ou saiu', forma: 'Forma', dia: 'Dia', nome: 'Nome', pai: 'Lugar em Páginas', modelo: 'Modelo' }
const TABELA: Partial<Record<Tabela, string>> = { tarefas: 'Tarefa', entrada: 'Entrada', paginas: 'Página', linhas: 'Linha' }

async function mostra(f: string, v: unknown, mats: Materia[], col?: Coluna): Promise<string> {
  if (v === undefined || v === '' || v === null) return 'vazio'
  if (col) {
    const L = Array.isArray(v) ? v : [v]
    if (col.tipo === 'relacao') {
      const R = (await bd.linhas.bulkGet(L.map(String))).filter(l => !!l)
      return R.map(l => String(Object.values(l.v).find(x => typeof x === 'string') ?? 'Linha')).join(', ') || 'vazio'
    }
    if (col.opcoes) return L.map(x => col.opcoes!.find(o => o.id === x)?.nome ?? String(x)).join(', ')
    if (col.tipo === 'moeda' && typeof v === 'number') return reais(v)
    if (col.tipo === 'data' && typeof v === 'string') return dataFalada(v)
  }
  if (typeof v === 'boolean') return v ? 'sim' : 'não'
  if (f === 'estado') return v === 'feita' ? 'Feita' : 'Aberta'
  if (f === 'vence' || f === 'dia') return dataFalada(String(v))
  if (f === 'hora') return horaFalada(String(v))
  if (f === 'mat') return mats.find(m => m.id === v)?.nome ?? 'Outra matéria'
  if (f === 'centavos') return reais(Number(v))
  if (f === 'repete') return repeteFalado(v as never)
  if (f === 'pai' || f === 'meta') return ((await bd.paginas.get(String(v)))?.nome || String((await bd.linhas.get(String(v)))?.v.nome ?? '')) || 'Outra'
  return typeof v === 'object' ? 'outro valor' : typeof v === 'number' ? v.toLocaleString('pt-BR') : String(v)
}
async function ver(c: Conflito, mats: Materia[]): Promise<Visto | null> {
  const t = c.tabela as Tabela
  const o = (await bd.table(t).get(c.alvo)) as Reg | undefined
  if (!o) return null
  const pag = t === 'linhas' ? await bd.paginas.get((o as unknown as Linha).base) : undefined
  const base = t === 'linhas' ? await bd.bases.get((o as unknown as Linha).base) : undefined
  const onde = pag ? pag.nome || 'Planilha' : (TABELA[t] ?? '')
  const vai = t === 'paginas' ? (o.modulo as string | undefined) || 'p/' + c.alvo : pag ? pag.modulo || 'p/' + pag.id : t === 'tarefas' ? 'tarefas' : 'entrada'
  if (pag && fechado(pag.modulo)) return { c, nome: 'Trancado pelo PIN', onde, campo: '', fica: '', outro: '', trancado: true, abre: pag.modulo }
  const tit = base && colTitulo(base)
  const nome = String(t === 'linhas' ? ((tit && (o as unknown as Linha).v[tit.id]) ?? 'Linha') : (o.titulo ?? o.nome ?? o.texto ?? '')).slice(0, 120) || 'Sem nome'
  if (c.tipo !== 'campo') return { c, nome, onde, campo: '', fica: '', outro: '', abre: vai }
  const f = c.campo!
  const col = t === 'linhas' ? base?.colunas.find(x => x.id === f.slice(2)) : undefined
  if (t === 'linhas' && !col) return null
  const outro = t === 'linhas' ? abreCelula(c.alvo, f.slice(2), c.outro as Valor) : c.outro
  const agora = valorDe(t, o, f)
  // Alguém já acertou à mão, ou falta uma chave para ler
  if (igual(agora, outro) || cifrada(outro)) return null
  return { c, nome, onde, campo: col?.nome ?? CAMPO[f] ?? f, fica: await mostra(f, agora, mats, col), outro: await mostra(f, outro, mats, col), abre: vai }
}
export function useConflitos(mats: Materia[]): Visto[] | undefined {
  const { aberta, pronta } = useTranca()
  return useLiveQuery(async () => {
    const L = (await bd.conflitos.toArray()).filter(c => !c.lixo).sort((a, b) => b.criado - a.criado)
    return (await Promise.all(L.map(c => ver(c, mats)))).filter(v => v !== null)
  }, [aberta, pronta, mats.length])
}
export const resolver = (L: Conflito[]) => gravar(L.map(c => ({ tabela: 'conflitos', id: c.id, campos: null }) as Mudanca))
export async function usarOutra(c: Conflito) {
  const some = { tabela: 'conflitos', id: c.id, campos: null } as Mudanca
  if (c.tipo === 'voltou') return gravar([{ tabela: c.tabela, id: c.alvo, campos: { lixo: Date.now() } } as Mudanca, some])
  const f = c.campo!
  const campos =
    c.tabela === 'linhas'
      ? { v: { [f.slice(2)]: abreCelula(c.alvo, f.slice(2), c.outro as Valor) } }
      : { [f]: c.outro, ...(c.tabela === 'tarefas' && f === 'estado' && { feitaEm: c.outro === 'feita' ? Date.now() : undefined }) }
  return gravar([{ tabela: c.tabela, id: c.alvo, campos } as Mudanca, some])
}

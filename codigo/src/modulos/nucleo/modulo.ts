import { bd } from '../../dados/banco'
import type { Linha, Modulo, Valor } from '../../dados/esquema'
import { aoGravar, gravar, type Mudanca } from '../../dados/gravar'
import { novoId } from '../../dados/relogio'
import { carregarLinhas, folha } from '../../dados/vivo'
import { SEMENTES, type Semente } from './sementes'

/** Cria as planilhas do módulo na primeira vez que ele é usado e acrescenta colunas que surgiram depois */
const prontas = new Map<Modulo, Promise<void>>()
export function garantir(m: Modulo): Promise<void> {
  // Hábito aponta para meta: as duas planilhas precisam existir
  const p = prontas.get(m) ?? (m === 'habitos' ? garantir('metas').then(() => montar(m)) : montar(m)).catch(e => (prontas.delete(m), Promise.reject(e)))
  prontas.set(m, p)
  return p
}
// Restaurar um backup pode ter tirado as planilhas
aoGravar(A => A.some(a => a.tabela === 'bases' && !a.novo && a.id.startsWith('m-')) && prontas.clear())

/** Tudo que uma planilha pronta tem ao nascer */
export function daSemente(s: Semente, k: number): Mudanca[] {
  return [
    { tabela: 'paginas', id: s.id, campos: { modulo: s.modulo, nome: s.nome, tipo: 'planilha', ordem: 1000 + k } },
    { tabela: 'bases', id: s.id, campos: { colunas: s.colunas } },
    ...s.visoes.map((v, i): Mudanca => ({ tabela: 'visoes', id: `${s.id}-v${i}`, campos: { ...v, base: s.id, ordem: i } })),
    ...(s.linhas ?? []).map((v, i): Mudanca => ({ tabela: 'linhas', id: `${s.id}-${i + 1}`, campos: { base: s.id, ordem: i, v } })),
  ]
}
async function montar(m: Modulo) {
  const M: Mudanca[] = []
  const S = SEMENTES.filter(s => s.modulo === m)
  for (const [k, s] of S.entries()) {
    const [p, b] = await Promise.all([bd.paginas.get(s.id), bd.bases.get(s.id)])
    if (!p || p.lixo || p.modulo !== m) M.push({ tabela: 'paginas', id: s.id, campos: { modulo: m, lixo: undefined, ...(!p && { nome: s.nome, tipo: 'planilha', ordem: 1000 + k }) } })
    if (b) {
      const faltam = s.colunas.filter(c => !b.colunas.some(x => x.id === c.id))
      if (faltam.length) M.push({ tabela: 'bases', id: s.id, campos: { colunas: [...b.colunas, ...faltam] } })
      continue
    }
    M.push(...daSemente(s, k).slice(1))
  }
  if (M.length) await gravar(M, { semente: true })
}

export const linhasDe = async (base: string): Promise<Linha[]> => {
  if (!folha(base)?.tudo) await carregarLinhas(base)
  return folha(base)?.linhas ?? []
}

let ultima = 0
/** Linha nova no fim da planilha. A hora serve de ordem: sempre cresce, mesmo entre aparelhos */
export function novaLinhaDe(base: string, v: Record<string, Valor | undefined>, id = novoId()): Mudanca {
  ultima = Math.max(Date.now(), ultima + 1)
  return { tabela: 'linhas', id, campos: { base, ordem: ultima, lixo: undefined, v } }
}
export const celulas = (id: string, v: Record<string, Valor | undefined>): Mudanca => ({ tabela: 'linhas', id, campos: { v } })

export const leAjuste = async <T>(id: string): Promise<T | undefined> => (await bd.ajustes.get(id))?.v as T | undefined
export const poeAjuste = (id: string, v: unknown) => gravar([{ tabela: 'ajustes', id, campos: { v } }])
export const textoDe = (v: Valor | undefined) => (typeof v === 'string' ? v : '')
export const numeroDe = (v: Valor | undefined) => (typeof v === 'number' ? v : undefined)

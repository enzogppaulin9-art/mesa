import type { Coluna } from '../../dados/esquema'
import { Data, Erro, mostrar, type Motor } from '../../motor/base'
import { escreverCsv } from '../../planilha/csv'
import { escreverXlsx, type Folha } from '../../planilha/xlsx'

export function baixar(b: Blob, nome: string) {
  const u = URL.createObjectURL(b)
  const a = Object.assign(document.createElement('a'), { href: u, download: nome.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim() || 'arquivo' })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(u), 60000)
}
/** As linhas pedidas, com o resultado das contas. Número, data e dinheiro saem como número, data e dinheiro */
export function folhaDe(m: Motor, b: string, C: Coluna[], L: number[]): Folha {
  const p = m.P.get(b)!
  return {
    nome: p.nome || 'Planilha',
    colunas: C.map(c => ({ nome: c.nome, larg: c.larg })),
    linhas: L.map(i =>
      C.map(c => {
        const v = m.valor(b, i, c.id)
        if (v === null || v instanceof Erro) return { v: null }
        if (v instanceof Data) return { v: v.n, fmt: 'data' as const }
        if (typeof v === 'number') return { v, fmt: c.fmt === 'data' ? ('data' as const) : c.fmt === 'porcento' ? ('porcento' as const) : c.tipo === 'moeda' || c.fmt === 'moeda' ? ('moeda' as const) : undefined }
        return { v }
      }),
    ),
  }
}
export function exportar(m: Motor, b: string, C: Coluna[], L: number[], tipo: 'xlsx' | 'csv') {
  const nome = m.P.get(b)!.nome || 'Planilha'
  if (tipo === 'xlsx') return baixar(new Blob([escreverXlsx([folhaDe(m, b, C, L)]) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nome + '.xlsx')
  const T = L.map(i => C.map(c => { const v = m.valor(b, i, c.id); return v instanceof Erro ? '' : mostrar(v, c) }))
  baixar(new Blob([escreverCsv(C.map(c => c.nome), T)], { type: 'text/csv' }), nome + '.csv')
}

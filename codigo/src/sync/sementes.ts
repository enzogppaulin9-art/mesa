import { bd } from '../dados/banco'
import { crua } from '../dados/cofre'
import type { Tabela } from '../dados/esquema'
import { ZERO } from '../dados/relogio'
import { daSemente } from '../modulos/nucleo/modulo'
import { SEMENTES } from '../modulos/nucleo/sementes'
import { camposDe, igual, valorDe, type Reg } from './junta'

/** O que veio pronto com o app e ninguém mudou não pode vencer o que a pessoa mudou no outro aparelho:
    antes da fase 5, essas planilhas nasciam com a hora em que o módulo foi aberto */
export async function rebaixar() {
  const T: Tabela[] = ['paginas', 'bases', 'visoes', 'linhas']
  await bd.transaction('rw', T.map(t => bd.table(t)), async tr => {
    crua(tr)
    for (const s of SEMENTES)
      for (const m of daSemente(s, 0)) {
        const o = (await bd.table(m.tabela).get(m.id)) as Reg | undefined
        if (!o?.r) continue
        const c = { id: m.id, criado: 0, mod: 0, ...m.campos } as Reg
        const r: Record<string, string> = {}
        for (const f of camposDe(m.tabela, o)) r[f] = f === 'ordem' || igual(valorDe(m.tabela, o, f), valorDe(m.tabela, c, f)) ? ZERO : (o.r[f] ?? o.r['*'] ?? ZERO)
        await bd.table(m.tabela).put({ ...o, r: Object.values(r).every(x => x === ZERO) && m.tabela === 'linhas' ? { '*': ZERO } : r })
      }
  })
}

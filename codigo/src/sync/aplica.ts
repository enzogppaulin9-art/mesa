import Dexie, { type Table } from 'dexie'
import { bd, type NaFila } from '../dados/banco'
import { abreCelula, abreLinha, cifrada, crua } from '../dados/cofre'
import { ESQUEMAS, TABELAS, type Conflito, type Linha, type Tabela } from '../dados/esquema'
import { avisar, type Aviso } from '../dados/gravar'
import { lojaPaginas } from '../dados/vivo'
import { ligacoes, soTexto, type Bloco } from '../modulos/paginas/markdown'
import { marca, novoId, relogioDe, segue } from '../dados/relogio'
import { camposDe, igual, juntar, porDentro, ultimoRelogio, valorDe, type Disputa, type Reg } from './junta'

/* Põe no banco daqui o que chegou do servidor, juntando com o que mudou aqui e ainda não foi */
/** Como um registro viaja: inteiro, ou só a marca de que saiu de vez */
export interface Pacote {
  t: Tabela
  id: string
  o?: Reg
  x?: string
}
export const lerPacote = (p: unknown): Pacote | null => {
  const { t, id, o, x } = (p ?? {}) as Pacote
  if (!TABELAS.includes(t) || typeof id !== 'string') return null
  if (typeof x === 'string') return { t, id, x }
  const r = ESQUEMAS[t].safeParse(o)
  return r.success && r.data.id === id ? { t, id, o: r.data as unknown as Reg } : null
}
const CONFLITOS_MAX = 300
const lojas = (T: Iterable<Tabela>, ...mais: unknown[]) => [...[...new Set(T)].map(t => bd.table(t)), ...mais] as Table[]

/** Devolve as páginas cujo texto mudou e quantos conflitos novos apareceram */
export async function aplicar(P: Pacote[]): Promise<{ paginas: string[]; conflitos: number; anexos: string[] }> {
  const avisos: Aviso = []
  const paginas: string[] = []
  const anexos: string[] = []
  const novos: Conflito[] = []
  const tabelas = [...new Set(P.map(p => p.t))]
  if (!P.length) return { paginas, conflitos: 0, anexos }
  await bd.transaction('rw', lojas([...tabelas, 'linhas', 'paginas', 'conflitos'], bd.fila, bd.arquivos), async tr => {
    crua(tr)
    for (const p of P) for (const m of p.x ? [p.x] : Object.values(p.o!.r ?? {})) segue(m)
    const anotar = (t: Tabela, o: Reg, D: Disputa[]) => {
      for (const d of D) {
        // O mesmo valor guardado com cifras diferentes não é conflito
        if (t === 'linhas' && d.campo && cifrada(d.ficou) && cifrada(d.outro)) {
          const c = d.campo.slice(2)
          const [a, b] = [abreCelula(o.id, c, d.ficou), abreCelula(o.id, c, d.outro)]
          if (!cifrada(a) && igual(a, b)) continue
        }
        const m = marca()
        const c = { id: novoId(), tipo: d.tipo, tabela: t, alvo: o.id, campo: d.campo, ficou: d.ficou, outro: d.outro, de: d.de, criado: Date.now(), mod: Date.now() }
        const r = ESQUEMAS.conflitos.safeParse({ ...c, r: Object.fromEntries(Object.keys(c).filter(k => k !== 'id' && k !== 'mod' && k !== 'criado').map(k => [k, m])) })
        if (r.success) novos.push(r.data)
      }
    }
    for (const t of tabelas) {
      const tab = bd.table(t)
      const L = P.filter(p => p.t === t)
      const ids = L.map(p => p.id)
      const daqui = (await tab.bulkGet(ids)) as (Reg | undefined)[]
      const F = new Map((await bd.fila.where('[tabela+id]').anyOf(ids.map(id => [t, id])).toArray()).map(f => [f.id, f]))
      const poe: Reg[] = []
      const tira: string[] = []
      const filaFora: number[] = []
      const filaNova: Omit<NaFila, 'n'>[] = []
      const anota = (o: Reg, D: Disputa[]) => anotar(t, o, D)
      L.forEach((p, i) => {
        const l = daqui[i]
        const f = F.get(p.id)
        if (p.x !== undefined) {
          if (!l) return void (f && filaFora.push(f.n))
          // Mudou aqui depois de sair lá: a mudança vence, e tudo volta para o servidor
          if (f?.op === 'por' && f.campos.some(c => (c === '*' ? ultimoRelogio(l) : relogioDe(l, c)) > p.x!)) {
            filaFora.push(f.n)
            filaNova.push({ tabela: t, id: p.id, op: 'por', campos: f.campos, em: f.em, de: {}, velho: {} })
            return
          }
          tira.push(p.id)
          if (f) filaFora.push(f.n)
          avisos.push({ tabela: t, id: p.id, novo: undefined })
          return
        }
        const o = p.o!
        if (!l) {
          if (f?.op === 'tirar') {
            // Saiu de vez aqui. Só volta se alguém mexeu nele depois da última versão que se viu
            if (ultimoRelogio(o) <= (f.vista ?? '')) return
            filaFora.push(f.n)
            anota(o, f.vista === undefined ? [] : [{ tipo: 'voltou', de: f.marca ?? '' }])
          }
          poe.push(o)
          avisos.push({ tabela: t, id: p.id, novo: o })
          if (t === 'paginas') paginas.push(p.id)
          if (t === 'anexos') anexos.push(p.id)
          return
        }
        const j = juntar(t, l, o, f?.op === 'por' ? f : undefined, marca, novoId)
        anota(j.novo, j.disputas)
        if (f) filaFora.push(f.n)
        if (j.campos.length) filaNova.push({ tabela: t, id: p.id, op: 'por', campos: j.campos, em: f?.em ?? Date.now(), de: j.de, velho: j.velho })
        if (!j.mudou) return
        if (t === 'paginas' && j.texto) derivar(j.novo)
        const r = ESQUEMAS[t].safeParse(j.novo)
        // Juntos passaram de algum limite: fica o de lá, inteiro, em vez de travar tudo
        if (!r.success) console.error(t, r.error)
        const novo = (r.success ? r.data : o) as unknown as Reg
        poe.push(novo)
        avisos.push({ tabela: t, id: p.id, novo })
        if (t === 'paginas' && !igual(l.blocos, novo.blocos)) paginas.push(p.id)
      })
      await tab.bulkPut(poe)
      await tab.bulkDelete(tira)
      if (t === 'anexos') await bd.arquivos.bulkDelete(tira)
      await bd.fila.bulkDelete(filaFora)
      await bd.fila.bulkAdd(filaNova)
    }
    await semDono(avisos, (p, de) => anotar('paginas', p, [{ tipo: 'voltou', de }]))
    if (novos.length) {
      await bd.conflitos.bulkPut(novos)
      await bd.fila.bulkAdd(novos.map(c => ({ tabela: 'conflitos' as const, id: c.id, op: 'por' as const, campos: Object.keys(c.r ?? {}), em: c.criado, de: {}, velho: {} })))
      avisos.push(...novos.map(c => ({ tabela: 'conflitos' as const, id: c.id, novo: c })))
      // Uma briga sem fim não pode encher o app: ficam os mais novos
      const demais = (await bd.conflitos.toCollection().primaryKeys()).length - CONFLITOS_MAX
      if (demais > 0) {
        const V = (await bd.conflitos.toArray()).sort((a, b) => a.criado - b.criado).slice(0, demais)
        await bd.conflitos.bulkDelete(V.map(v => v.id))
        const FV = await bd.fila.where('[tabela+id]').anyOf(V.map(v => ['conflitos', v.id])).toArray()
        await bd.fila.bulkDelete(FV.map(f => f.n))
        await bd.fila.bulkAdd(V.map(v => ({ tabela: 'conflitos' as const, id: v.id, op: 'tirar' as const, campos: [], em: Date.now(), vista: ultimoRelogio(v as unknown as Reg), marca: marca() })))
      }
    }
  })
  avisar(avisos.map(a => (a.tabela === 'linhas' && a.novo ? { ...a, novo: abreLinha(a.novo as Linha) } : a)))
  return { paginas, conflitos: novos.length, anexos }
}
/** O texto da busca e as ligações saem dos blocos */
function derivar(p: Reg) {
  const B = p.blocos as Bloco[] | undefined
  const D = { texto: soTexto(B, i => lojaPaginas.dados?.get(i)?.nome), liga: ligacoes(B) }
  for (const f of ['texto', 'liga'] as const) if (!igual(p[f], D[f])) (p[f] = D[f]), (p.r = { ...p.r, [f]: marca() })
}
/** Linha mudada em um aparelho enquanto a planilha ia para a lixeira no outro: a planilha volta, para a linha não sumir com ela */
async function semDono(avisos: Aviso, voltou: (p: Reg, de: string) => void) {
  const pendentes = async () => new Set((await bd.fila.where('[tabela+id]').between(['linhas', Dexie.minKey], ['linhas', Dexie.maxKey]).toArray()).filter(f => f.op === 'por' && !f.campos.includes('*')).map(f => f.id))
  const B = new Set<string>()
  const foram = avisos.filter(a => a.tabela === 'paginas' && (a.novo as Reg | undefined)?.lixo !== undefined).map(a => a.id)
  if (foram.length) {
    const L = (await bd.linhas.bulkGet([...(await pendentes())])).filter((l): l is Linha => !!l && !l.lixo)
    for (const l of L) if (foram.includes(l.base)) B.add(l.base)
  }
  const mexidas = new Set(avisos.filter(a => a.tabela === 'linhas' && a.novo && !(a.novo as Linha).lixo).map(a => (a.novo as Linha).base))
  if (mexidas.size) {
    const F = await bd.fila.where('[tabela+id]').anyOf([...mexidas].map(b => ['paginas', b])).toArray()
    for (const f of F) if (f.op === 'por' && f.campos.includes('lixo')) B.add(f.id)
  }
  for (const p of (await bd.paginas.bulkGet([...B])) as unknown as (Reg | undefined)[]) {
    if (!p || p.lixo === undefined) continue
    const de = relogioDe(p, 'lixo')
    const { lixo: _, ...novo } = p
    novo.r = { ...p.r, lixo: marca() }
    await bd.paginas.put(novo as never)
    const f = await bd.fila.where('[tabela+id]').equals(['paginas', p.id]).first()
    if (f) await bd.fila.delete(f.n)
    await bd.fila.add({ tabela: 'paginas', id: p.id, op: 'por', em: Date.now(), campos: [...new Set([...(f?.campos ?? []), 'lixo'])], de: { lixo: de, ...f?.de }, velho: f?.velho ?? {} })
    avisos.push({ tabela: 'paginas', id: p.id, novo })
    voltou(novo as Reg, de)
  }
}

/** O que está na fila, pronto para ir. Só o que cabe em um envio */
export interface Envio {
  n: number
  p: Pacote
}
export async function juntarEnvio(max = 1500): Promise<Envio[]> {
  const R: Envio[] = []
  await bd.transaction('r', lojas(TABELAS, bd.fila), async tr => {
    crua(tr)
    const F = await bd.fila.orderBy('n').limit(max).toArray()
    const por = new Map<Tabela, NaFila[]>()
    for (const f of F) por.set(f.tabela, [...(por.get(f.tabela) ?? []), f])
    for (const [t, L] of por) {
      const V = (await bd.table(t).bulkGet(L.map(f => f.id))) as (Reg | undefined)[]
      L.forEach((f, i) => R.push({ n: f.n, p: V[i] ? { t, id: f.id, o: V[i] } : { t, id: f.id, x: f.marca ?? marca() } }))
    }
  })
  return R.sort((a, b) => a.n - b.n)
}
/** O servidor recebeu. O que mudou de novo enquanto ia continua na fila, agora comparado com o que foi */
export async function confirmar(E: Envio[]) {
  await bd.transaction('rw', lojas(E.map(e => e.p.t), bd.fila), async tr => {
    crua(tr)
    const F = await bd.fila.where('[tabela+id]').anyOf(E.map(e => [e.p.t, e.p.id])).toArray()
    const foi = new Map(E.map(e => [e.p.t + '/' + e.p.id, e]))
    const M: NaFila[] = []
    const D: number[] = []
    for (const f of F) {
      const e = foi.get(f.tabela + '/' + f.id)!
      if (f.n === e.n) D.push(f.n)
      else if (f.op === 'por') {
        const o = e.p.o
        const l = (await bd.table(f.tabela).get(f.id)) as Reg | undefined
        if (!l) continue
        const C = camposDe(f.tabela, l).filter(c => !o || relogioDe(l, c) !== relogioDe(o, c))
        M.push({ ...f, campos: C, de: Object.fromEntries(o ? C.map(c => [c, relogioDe(o, c)]) : []), velho: Object.fromEntries(o ? C.filter(c => porDentro(f.tabela, c) && o[c] !== undefined).map(c => [c, valorDe(f.tabela, o, c)]) : []) })
      } else if (e.p.o) M.push({ ...f, vista: ultimoRelogio(e.p.o) })
    }
    await bd.fila.bulkDelete(D)
    await bd.fila.bulkPut(M)
  })
}
/** Põe tudo na fila: a primeira vez que este aparelho entra (não se sabe o que mudou em relação ao servidor),
    ou quando a cópia do servidor começou de novo (os aparelhos já se conhecem) */
export async function porTudoNaFila(primeira: boolean) {
  await bd.transaction('rw', lojas(TABELAS, bd.fila), async tr => {
    crua(tr)
    const F = new Map((await bd.fila.toArray()).map(f => [f.tabela + '/' + f.id, f]))
    const N: Omit<NaFila, 'n'>[] = []
    for (const t of TABELAS)
      for (const o of (await bd.table(t).toArray()) as Reg[]) {
        const f = F.get(t + '/' + o.id)
        N.push({ tabela: t, id: o.id, op: 'por', campos: primeira ? ['*'] : (f?.campos ?? []), em: f?.em ?? o.mod, de: (!primeira && f?.de) || {}, velho: (!primeira && f?.velho) || {} })
      }
    // Só se avisa que algo saiu quando se sabe o que saiu
    for (const f of F.values()) if (f.op === 'tirar' && f.vista !== undefined) N.push({ tabela: f.tabela, id: f.id, op: 'tirar', campos: [], em: f.em, vista: f.vista, marca: f.marca })
    await bd.fila.clear()
    await bd.fila.bulkAdd(N)
  })
}

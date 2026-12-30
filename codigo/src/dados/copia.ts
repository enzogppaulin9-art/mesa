import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { paraMarkdown, type Bloco } from '../modulos/paginas/markdown'
import { mostrar } from '../motor/base'
import { escreverCsv as csv } from '../planilha/csv'
import { bd, leConf, poeConf, type Foto } from './banco'
import { hojeISO } from './datas'
import { ESQUEMAS, TABELAS, type Pagina, type Registro, type Tabela } from './esquema'
import { gravar, type Mudanca } from './gravar'
import { novoId } from './relogio'
import { motorDe } from './vivo'

/* Backup: um .zip que abre em qualquer computador. mesa.json serve para restaurar; o resto é para ler fora daqui. */
type Dados = { [T in Tabela]: Registro[T][] }
const VERSAO = 4
export interface Copia {
  app: 'mesa'
  versao: number
  feito: number
  dados: Dados
}

const tudo = async () => Object.fromEntries(await Promise.all(TABELAS.map(async t => [t, await bd.table(t).toArray()]))) as Dados
const conta = (d: Dados) => TABELAS.reduce((s, t) => s + d[t].length, 0)
const br = (iso?: string) => (iso ? iso.split('-').reverse().join('/') : '')

export async function montarCopia(caderno?: Uint8Array | null): Promise<Blob> {
  const dados = await tudo()
  const c: Copia = { app: 'mesa', versao: VERSAO, feito: Date.now(), dados }
  const T = dados.tarefas.filter(t => !t.lixo)
  const E = dados.entrada.filter(e => !e.lixo)
  const Z: Zippable = {
    'mesa.json': strToU8(JSON.stringify(c)),
    'tarefas.csv': strToU8(csv(['Tarefa', 'Dia', 'Hora', 'Situação', 'Detalhes'], T.map(t => [t.titulo, br(t.vence), t.hora, t.estado, t.detalhe]))),
    'despesas.csv': strToU8(
      csv(
        ['Dia', 'Descrição', 'Valor', 'Entrou ou saiu', 'Forma'],
        E.filter(e => e.tipo === 'despesa').map(e => [br(e.dia), e.texto, ((e.centavos ?? 0) / 100).toFixed(2).replace('.', ','), e.recebido ? 'entrou' : 'saiu', e.forma]),
      ),
    ),
    'entrada.md': strToU8('# Entrada\n\n' + E.filter(e => e.tipo !== 'despesa').map(e => `- ${e.tipo === 'ideia' ? '(ideia) ' : ''}${e.texto.replace(/\n/g, '\n  ')}`).join('\n') + '\n'),
  }
  await porPaginas(Z, dados)
  if (caderno) Z['caderno.zip'] = [caderno, { level: 0 }]
  return new Blob([zipSync(Z) as BlobPart], { type: 'application/zip' })
}
/** Páginas em Markdown e planilhas em CSV, em pastas iguais à árvore do app */
async function porPaginas(Z: Zippable, d: Dados) {
  const P = new Map(d.paginas.filter(p => !p.lixo).map(p => [p.id, p]))
  if (!P.size) return
  const limpo = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 60) || 'Sem nome'
  const caminho = (p: Pagina, n = 0): string => {
    const pai = p.pai && n < 30 ? P.get(p.pai) : undefined
    return (pai ? caminho(pai, n + 1) + '/' : 'paginas/') + limpo(p.nome)
  }
  const usados = new Set<string>()
  const livre = (c: string, fim: string) => {
    let k = c + fim
    for (let n = 2; usados.has(k.toLowerCase()); n++) k = `${c} (${n})${fim}`
    usados.add(k.toLowerCase())
    return k
  }
  const nome = (id: string) => P.get(id)?.nome
  const A = new Map(d.anexos.map(a => [a.id, `anexos/${a.id}-${limpo(a.nome)}`]))
  const planilhas = [...P.values()].filter(p => p.tipo === 'planilha')
  const m = await motorDe(planilhas.map(p => p.id))
  for (const p of P.values()) {
    if (p.tipo === 'texto') {
      const fundo = '../'.repeat(caminho(p).split('/').length - 1)
      Z[livre(caminho(p), '.md')] = strToU8(`# ${p.nome || 'Sem nome'}\n\n${p.tags?.length ? p.tags.map(t => '#' + t).join(' ') + '\n\n' : ''}${paraMarkdown(p.blocos as Bloco[] | undefined, nome, u => (u.startsWith('anexo:') ? encodeURI(fundo + (A.get(u.slice(6)) ?? '')) : u))}`)
      continue
    }
    const x = m.P.get(p.id)
    if (!x) continue
    const C = x.base.colunas
    Z[livre(caminho(p), '.csv')] = strToU8(csv(C.map(c => c.nome), x.linhas.map((_, i) => C.map(c => mostrar(m.valor(p.id, i, c.id), c)))))
  }
  for (const a of await bd.arquivos.toArray()) if (A.has(a.id)) Z[A.get(a.id)!] = [new Uint8Array(await a.blob.arrayBuffer()), { level: 0 }]
}
export const nomeCopia = () => `mesa-${hojeISO()}.zip`
export const copiaFeita = () => poeConf('ultimaCopia', Date.now())

export interface Lida {
  copia: Copia
  ruins: number
  temCaderno: boolean
  /** Arquivos das páginas, pelo id do anexo */
  arquivos: Map<string, Uint8Array>
}
export class ErroCopia extends Error {}

export function lerCopia(b: Uint8Array): Lida {
  let texto: string
  let temCaderno = false
  const arquivos = new Map<string, Uint8Array>()
  if (b[0] === 0x50 && b[1] === 0x4b) {
    let Z: Record<string, Uint8Array>
    try {
      Z = unzipSync(b, { filter: f => f.name === 'mesa.json' || /^anexos\/[\w-]+-/.test(f.name) || ((temCaderno ||= f.name === 'caderno.zip'), false) })
    } catch {
      throw new ErroCopia('Este arquivo está incompleto ou com defeito. Tente baixar de novo.')
    }
    if (!Z['mesa.json']) throw new ErroCopia('Este .zip não é um backup da Mesa.')
    texto = strFromU8(Z['mesa.json'])
    for (const [n, b] of Object.entries(Z)) if (n.startsWith('anexos/')) arquivos.set(n.slice(7, n.indexOf('-', 7)), b)
  } else texto = strFromU8(b)
  return { ...conferir(texto), temCaderno, arquivos }
}

export function conferir(texto: string): { copia: Copia; ruins: number } {
  let j: Partial<Copia>
  try {
    j = JSON.parse(texto.replace(/^\ufeff/, ''))
  } catch {
    throw new ErroCopia('Não consegui ler este arquivo. Escolha o backup .zip que a Mesa salvou.')
  }
  if (j?.app !== 'mesa' || !j.dados) throw new ErroCopia('Este arquivo não é um backup da Mesa.')
  if ((j.versao ?? 0) > VERSAO) throw new ErroCopia('Este backup é de uma versão mais nova da Mesa. Atualize o app e tente de novo.')
  let ruins = 0
  const D = j.dados as Partial<Record<Tabela, unknown>>
  const dados = Object.fromEntries(
    TABELAS.map(t => [
      t,
      // Backup da fase 1 não tem páginas nem planilhas: ficam vazias
      (Array.isArray(D[t]) ? (D[t] as unknown[]) : []).flatMap(o => {
        const r = ESQUEMAS[t].safeParse(o)
        if (r.success) return [r.data]
        ruins++
        return []
      }),
    ]),
  ) as unknown as Dados
  return { copia: { app: 'mesa', versao: VERSAO, feito: Number(j.feito) || 0, dados }, ruins }
}

/** juntar: fica o mais novo de cada item, e nada daqui some. trocar: fica só o que está no backup. */
export async function restaurar(c: Copia, modo: 'juntar' | 'trocar', arquivos?: Map<string, Uint8Array>): Promise<number> {
  await fotografar('antes')
  if (arquivos?.size) {
    const tipo = new Map(c.dados.anexos.map(a => [a.id, a.tipo]))
    await bd.arquivos.bulkPut([...arquivos].filter(([id]) => tipo.has(id)).map(([id, b]) => ({ id, blob: new Blob([b as BlobPart], { type: tipo.get(id) }) })))
  }
  const aqui = await tudo()
  const M: Mudanca[] = []
  for (const t of TABELAS) {
    const A = new Map<string, Registro[Tabela]>(aqui[t].map(o => [o.id, o]))
    for (const o of c.dados[t]) {
      const a = A.get(o.id)
      A.delete(o.id)
      if (a && modo === 'juntar' && a.mod >= o.mod) continue
      const { id, mod: _, r: __, ...campos } = o
      // O que existe aqui e não existe no backup também precisa sair
      const some = a ? Object.fromEntries(Object.keys(a).filter(k => !(k in o)).map(k => [k, undefined])) : {}
      // Nas planilhas, gravar junta célula a célula: as que o backup não tem precisam ser esvaziadas
      if (t === 'linhas' && a) (campos as { v: object }).v = { ...Object.fromEntries(Object.keys((a as Registro['linhas']).v).map(k => [k, undefined])), ...(o as Registro['linhas']).v }
      M.push({ tabela: t, id, campos: { ...some, ...campos } } as Mudanca)
    }
    if (modo === 'trocar') for (const id of A.keys()) M.push({ tabela: t, id, campos: null } as Mudanca)
  }
  await gravar(M)
  return M.length
}

// ---- fotos: cópias guardadas no próprio aparelho ----
const GUARDA = 7
export async function fotografar(motivo: Foto['motivo']): Promise<void> {
  const dados = await tudo()
  const itens = conta(dados)
  if (!itens) return
  const c: Copia = { app: 'mesa', versao: VERSAO, feito: Date.now(), dados }
  await bd.fotos.put({ id: novoId(), quando: Date.now(), motivo, itens, dados: await apertar(JSON.stringify(c)) })
  const L = (await bd.fotos.orderBy('quando').reverse().toArray()).filter(f => f.motivo === motivo)
  if (L.length > GUARDA) await bd.fotos.bulkDelete(L.slice(GUARDA).map(f => f.id))
}
/** Roda ao abrir: no máximo uma por dia */
export async function fotoDoDia() {
  const ultima = (await bd.fotos.orderBy('quando').reverse().toArray()).find(f => f.motivo === 'dia')
  if (!ultima || hojeISO(ultima.quando) !== hojeISO()) await fotografar('dia')
}
const passa = async (b: BlobPart, por: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(por)).arrayBuffer())
const apertar = (s: string) => passa(s, new CompressionStream('gzip'))
export const copiaDaFoto = async (f: Foto) => conferir(typeof f.dados === 'string' ? f.dados : strFromU8(await passa(f.dados as BlobPart, new DecompressionStream('gzip')))).copia

/** Dias desde o último backup; null quando ainda não há o que guardar */
export async function diasSemCopia(agora = Date.now()): Promise<number | null> {
  const d = await tudo()
  if (!conta(d)) return null
  const desde = (await leConf<number>('ultimaCopia')) ?? TABELAS.flatMap(t => d[t] as { criado: number }[]).reduce((m, o) => Math.min(m, o.criado), agora)
  return Math.floor((agora - desde) / 864e5)
}

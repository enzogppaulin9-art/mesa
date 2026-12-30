import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { bd, leConf, poeConf, type Foto } from './banco'
import { hojeISO } from './datas'
import { ESQUEMAS, TABELAS, type Entrada, type Tabela, type Tarefa } from './esquema'
import { gravar, type Mudanca } from './gravar'
import { novoId } from './relogio'

/* Backup: um .zip que abre em qualquer computador. mesa.json serve para restaurar; o resto é para ler fora daqui. */
type Dados = { tarefas: Tarefa[]; entrada: Entrada[] }
export interface Copia {
  app: 'mesa'
  versao: 1
  feito: number
  dados: Dados
}

const tudo = async (): Promise<Dados> => ({ tarefas: await bd.tarefas.toArray(), entrada: await bd.entrada.toArray() })
const conta = (d: Dados) => TABELAS.reduce((s, t) => s + d[t].length, 0)

const celula = (v: unknown) => {
  const s = v === undefined || v === null ? '' : String(v)
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
// Ponto e vírgula e BOM: é assim que o Excel em português abre direto em colunas
const csv = (cab: string[], L: unknown[][]) => '\ufeff' + [cab, ...L].map(l => l.map(celula).join(';')).join('\r\n')
const br = (iso?: string) => (iso ? iso.split('-').reverse().join('/') : '')

export async function montarCopia(caderno?: Uint8Array | null): Promise<Blob> {
  const dados = await tudo()
  const c: Copia = { app: 'mesa', versao: 1, feito: Date.now(), dados }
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
  if (caderno) Z['caderno.zip'] = [caderno, { level: 0 }]
  return new Blob([zipSync(Z) as BlobPart], { type: 'application/zip' })
}
export const nomeCopia = () => `mesa-${hojeISO()}.zip`
export const copiaFeita = () => poeConf('ultimaCopia', Date.now())

export interface Lida {
  copia: Copia
  ruins: number
  temCaderno: boolean
}
export class ErroCopia extends Error {}

export function lerCopia(b: Uint8Array): Lida {
  let texto: string
  let temCaderno = false
  if (b[0] === 0x50 && b[1] === 0x4b) {
    let Z: Record<string, Uint8Array>
    try {
      Z = unzipSync(b, { filter: f => f.name === 'mesa.json' || ((temCaderno ||= f.name === 'caderno.zip'), false) })
    } catch {
      throw new ErroCopia('Este arquivo está incompleto ou com defeito. Tente baixar de novo.')
    }
    if (!Z['mesa.json']) throw new ErroCopia('Este .zip não é um backup da Mesa.')
    texto = strFromU8(Z['mesa.json'])
  } else texto = strFromU8(b)
  return { ...conferir(texto), temCaderno }
}

function conferir(texto: string): { copia: Copia; ruins: number } {
  let j: Partial<Copia>
  try {
    j = JSON.parse(texto.replace(/^\ufeff/, ''))
  } catch {
    throw new ErroCopia('Não consegui ler este arquivo. Escolha o backup .zip que a Mesa salvou.')
  }
  if (j?.app !== 'mesa' || !j.dados) throw new ErroCopia('Este arquivo não é um backup da Mesa.')
  if ((j.versao ?? 0) > 1) throw new ErroCopia('Este backup é de uma versão mais nova da Mesa. Atualize o app e tente de novo.')
  let ruins = 0
  const boas = <T extends Tabela>(t: T) => {
    const L: unknown = j.dados![t]
    return (Array.isArray(L) ? L : []).flatMap(o => {
      const r = ESQUEMAS[t].safeParse(o)
      if (r.success) return [r.data]
      ruins++
      return []
    }) as Dados[T]
  }
  return { copia: { app: 'mesa', versao: 1, feito: Number(j.feito) || 0, dados: { tarefas: boas('tarefas'), entrada: boas('entrada') } }, ruins }
}

/** juntar: fica o mais novo de cada item, e nada daqui some. trocar: fica só o que está no backup. */
export async function restaurar(c: Copia, modo: 'juntar' | 'trocar'): Promise<number> {
  await fotografar('antes')
  const aqui = await tudo()
  const M: Mudanca[] = []
  for (const t of TABELAS) {
    const A = new Map<string, Tarefa | Entrada>(aqui[t].map(o => [o.id, o]))
    for (const o of c.dados[t]) {
      const a = A.get(o.id)
      A.delete(o.id)
      if (a && modo === 'juntar' && a.mod >= o.mod) continue
      const { id, mod: _, r: __, ...campos } = o
      // O que existe aqui e não existe no backup também precisa sair
      const some = a ? Object.fromEntries(Object.keys(a).filter(k => !(k in o)).map(k => [k, undefined])) : {}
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
  const c: Copia = { app: 'mesa', versao: 1, feito: Date.now(), dados }
  await bd.fotos.put({ id: novoId(), quando: Date.now(), motivo, itens, dados: JSON.stringify(c) })
  const L = (await bd.fotos.orderBy('quando').reverse().toArray()).filter(f => f.motivo === motivo)
  if (L.length > GUARDA) await bd.fotos.bulkDelete(L.slice(GUARDA).map(f => f.id))
}
/** Roda ao abrir: no máximo uma por dia */
export async function fotoDoDia() {
  const ultima = (await bd.fotos.orderBy('quando').reverse().toArray()).find(f => f.motivo === 'dia')
  if (!ultima || hojeISO(ultima.quando) !== hojeISO()) await fotografar('dia')
}
export const copiaDaFoto = (f: Foto) => conferir(f.dados).copia

/** Dias desde o último backup; null quando ainda não há o que guardar */
export async function diasSemCopia(agora = Date.now()): Promise<number | null> {
  const d = await tudo()
  if (!conta(d)) return null
  const desde = (await leConf<number>('ultimaCopia')) ?? [...d.tarefas, ...d.entrada].reduce((m, o) => Math.min(m, o.criado), agora)
  return Math.floor((agora - desde) / 864e5)
}

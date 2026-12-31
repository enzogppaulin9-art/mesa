import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'

/* Lê e escreve .xlsx sem biblioteca. A leitura traz também as fórmulas, as células mescladas
   e as listas de escolha, que os leitores prontos deixam de fora. */
export type Cru = string | number | boolean | null
export interface Cel {
  v: Cru
  /** Fórmula, já com as referências desta célula */
  f?: string
  fmt?: 'data' | 'porcento' | 'moeda'
  erro?: boolean
}
export interface Aba {
  nome: string
  /** cel[linha][coluna], a partir de 0 */
  cel: (Cel | undefined)[][]
  mescladas: Faixa[]
  listas: { faixas: Faixa[]; opcoes: string[] | null; de?: string }[]
  oculta: boolean
}
export interface Faixa {
  l1: number
  c1: number
  l2: number
  c2: number
}
export class ErroPlanilha extends Error {}

export const colunaDe = (s: string) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1
export const letra = (n: number): string => (n >= 26 ? letra(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + (n % 26))
export function faixaDe(s: string): Faixa | null {
  const m = /^\$?([A-Z]{1,3})\$?(\d{1,7})(?::\$?([A-Z]{1,3})\$?(\d{1,7}))?$/.exec(s.trim())
  if (!m) return null
  const c1 = colunaDe(m[1]!)
  const l1 = +m[2]! - 1
  return { c1, l1, c2: m[3] ? colunaDe(m[3]) : c1, l2: m[4] ? +m[4] - 1 : l1 }
}

// ---- XML: só o que um .xlsx usa ----
const ENT: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }
const solta = (s: string) => (s.includes('&') ? s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : (ENT[n] ?? m))) : s)
const atributos = (s: string) => {
  const o: Record<string, string> = {}
  for (const m of s.matchAll(/([\w:]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) o[m[1]!.replace(/^.*:/, '')] = solta(m[2] ?? m[3] ?? '')
  return o
}
/** Cada <nome ...>dentro</nome>, sem repetir o mesmo nome aninhado */
function* tags(x: string, nome: string): Generator<{ a: Record<string, string>; d: string }> {
  const r = new RegExp(`<(?:\\w+:)?${nome}(\\s[^>]*?)?(/>|>)`, 'g')
  const fim = new RegExp(`</(?:\\w+:)?${nome}\\s*>`, 'g')
  let m: RegExpExecArray | null
  while ((m = r.exec(x))) {
    const a = atributos(m[1] ?? '')
    if (m[2] === '/>') {
      yield { a, d: '' }
      continue
    }
    fim.lastIndex = r.lastIndex
    const f = fim.exec(x)
    if (!f) return
    yield { a, d: x.slice(r.lastIndex, f.index) }
    r.lastIndex = fim.lastIndex
  }
}
const primeira = (x: string, nome: string) => tags(x, nome).next().value as { a: Record<string, string>; d: string } | undefined
const textos = (x: string) => [...tags(x.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't')].map(t => solta(t.d)).join('')

function formatos(x: string | undefined): (Cel['fmt'] | undefined)[] {
  if (!x) return []
  const M = new Map([...tags(x, 'numFmt')].map(t => [t.a.numFmtId!, t.a.formatCode ?? '']))
  const xfs = primeira(x, 'cellXfs')?.d ?? ''
  return [...tags(xfs, 'xf')].map(({ a }) => {
    const n = +(a.numFmtId ?? 0)
    if ((n >= 14 && n <= 17) || n === 22) return 'data'
    if (n === 9 || n === 10) return 'porcento'
    if ((n >= 5 && n <= 8) || n === 42 || n === 44) return 'moeda'
    const c = (M.get(a.numFmtId ?? '') ?? '').replace(/"[^"]*"|\\./g, m => (/[R$€£]/.test(m) ? '$' : '')).replace(/\[(?!\$)[^\]]*\]/g, '')
    if (!c) return undefined
    if (c.includes('%')) return 'porcento'
    if (/[$€£]/.test(c)) return 'moeda'
    return /[dy]|m{3}|m.*[/-]/i.test(c) ? 'data' : undefined
  })
}

/** Fórmula repetida ("shared"): desloca as referências para a célula que está sendo lida */
export function deslocar(f: string, dl: number, dc: number): string {
  if (!dl && !dc) return f
  return f.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'!|(?<![\w.$])(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![\w(.])/g, (m, a, c, b, l) =>
    c === undefined ? m : `${a}${a ? c : letra(Math.max(0, colunaDe(c) + dc))}${b}${b ? l : Math.max(1, +l + dl)}`,
  )
}

export function lerXlsx(b: Uint8Array): Aba[] {
  if (b[0] === 0xd0 && b[1] === 0xcf) throw new ErroPlanilha('Este é um arquivo .xls antigo ou protegido com senha. Salve como .xlsx e tente de novo.')
  let tam = 0
  let Z: Record<string, Uint8Array>
  try {
    Z = unzipSync(b, {
      filter: f => {
        if (!/^xl\/(workbook\.xml|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml|_rels\/workbook\.xml\.rels)$/i.test(f.name)) return false
        tam += f.originalSize
        if (tam > 300e6) throw new ErroPlanilha('Esta planilha é grande demais para abrir aqui.')
        return true
      },
    })
  } catch (e) {
    throw e instanceof ErroPlanilha ? e : new ErroPlanilha('Não consegui abrir este arquivo. Confira se ele é .xlsx e baixe de novo.')
  }
  return lerPartes(n => {
    const k = Object.keys(Z).find(x => x.toLowerCase() === n.toLowerCase())
    return k ? strFromU8(Z[k]!) : undefined
  })
}
/** A planilha a partir das partes já soltas. O Caderno manda assim as que vêm do Google Drive */
export function lerPartes(le: (nome: string) => string | undefined): Aba[] {
  const wb = le('xl/workbook.xml')
  if (!wb) throw new ErroPlanilha('Este arquivo não é uma planilha do Excel.')
  const rels = new Map([...tags(le('xl/_rels/workbook.xml.rels') ?? '', 'Relationship')].map(t => [t.a.Id!, t.a.Target ?? '']))
  const S = [...tags(le('xl/sharedStrings.xml') ?? '', 'si')].map(t => textos(t.d))
  const F = formatos(le('xl/styles.xml'))
  const d1904 = /date1904="(1|true)"/.test(wb)
  return [...tags(wb, 'sheet')].flatMap(({ a }) => {
    const alvo = (rels.get(a.id ?? '') ?? '').replace(/^\/?(xl\/)?/, '')
    const x = le('xl/' + alvo)
    return x ? [lerAba(a.name ?? 'Aba', x, S, F, d1904, a.state === 'hidden' || a.state === 'veryHidden')] : []
  })
}
function lerAba(nome: string, x: string, S: string[], F: (Cel['fmt'] | undefined)[], d1904: boolean, oculta: boolean): Aba {
  const cel: Aba['cel'] = []
  const juntas = new Map<string, { f: string; l: number; c: number }>()
  const dados = primeira(x, 'sheetData')?.d ?? ''
  let l = -1
  for (const lin of tags(dados, 'row')) {
    l = lin.a.r ? +lin.a.r - 1 : l + 1
    let c = -1
    for (const k of tags(lin.d, 'c')) {
      const onde = k.a.r ? faixaDe(k.a.r) : null
      c = onde ? onde.c1 : c + 1
      const v = primeira(k.d, 'v')?.d
      const ft = primeira(k.d, 'f')
      let f = ft ? solta(ft.d) : undefined
      if (ft?.a.t === 'shared' && ft.a.si) {
        if (f) juntas.set(ft.a.si, { f, l, c })
        else {
          const j = juntas.get(ft.a.si)
          if (j) f = deslocar(j.f, l - j.l, c - j.c)
        }
      }
      let valor: Cru = null
      const o: Cel = { v: null }
      const t = k.a.t
      if (t === 's') valor = S[+(v ?? -1)] ?? ''
      else if (t === 'inlineStr') valor = textos(k.d)
      else if (t === 'str') valor = solta(v ?? '')
      else if (t === 'b') valor = v === '1'
      else if (t === 'e') (valor = null), (o.erro = true)
      else if (v !== undefined && v !== '') {
        valor = +v
        o.fmt = F[+(k.a.s ?? 0)]
        if (o.fmt === 'data' && d1904) valor += 1462
      }
      if (valor === '' && !f) valor = null
      if (!o.fmt && f) o.fmt = F[+(k.a.s ?? 0)]
      if (valor === null && !f) continue
      o.v = valor
      if (f) o.f = f.replace(/_xlfn\.(_xlws\.)?/g, '')
      ;(cel[l] ??= [])[c] = o
    }
  }
  const mescladas = [...tags(primeira(x, 'mergeCells')?.d ?? '', 'mergeCell')].flatMap(t => faixaDe(t.a.ref ?? '') ?? [])
  const listas = [...tags(x, 'dataValidation')]
    .filter(t => t.a.type === 'list')
    .map(t => {
      const f1 = solta(primeira(t.d, 'formula1')?.d ?? '').trim()
      const m = /^"([\s\S]*)"$/.exec(f1)
      return { faixas: (t.a.sqref ?? '').split(/\s+/).flatMap(s => faixaDe(s) ?? []), opcoes: m ? m[1]!.replace(/""/g, '"').split(',').map(s => s.trim()).filter(Boolean) : null, de: m ? undefined : f1 }
    })
  return { nome, cel, mescladas, listas, oculta }
}

// ---- escrever ----
const xml = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
export interface Folha {
  nome: string
  colunas: { nome: string; larg?: number }[]
  linhas: { v: Cru; fmt?: Cel['fmt'] }[][]
}
const ESTILO = { data: 2, porcento: 3, moeda: 4 }
export function escreverXlsx(A: Folha[]): Uint8Array {
  const usados = new Set<string>()
  const nomes = A.map(a => {
    const base = a.nome.replace(/[[\]*?/\\:]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Planilha'
    let n = base
    for (let i = 2; usados.has(n.toLowerCase()); i++) n = `${base.slice(0, 27)} ${i}`
    usados.add(n.toLowerCase())
    return n
  })
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const txt = (r: string, s: string, e = 0) => `<c r="${r}" t="inlineStr"${e ? ` s="${e}"` : ''}><is><t xml:space="preserve">${xml(s.slice(0, 32767))}</t></is></c>`
  const Z: Zippable = {
    '[Content_Types].xml': strToU8(`${cab}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${A.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    '_rels/.rels': strToU8(`${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(`${cab}<workbook ${ns} xmlns:r="${rel}"><sheets>${nomes.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`${cab}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${A.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${A.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(`${cab}<styleSheet ${ns}><numFmts count="2"><numFmt numFmtId="170" formatCode="dd/mm/yyyy"/><numFmt numFmtId="171" formatCode="&quot;R$&quot;\\ #,##0.00;\\-&quot;R$&quot;\\ #,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="170" applyNumberFormat="1"/><xf numFmtId="10" applyNumberFormat="1"/><xf numFmtId="171" applyNumberFormat="1"/></cellXfs></styleSheet>`),
  }
  A.forEach((a, i) => {
    const L = a.linhas.map((l, n) => `<row r="${n + 2}">${l.map(({ v, fmt }, c) => {
      const r = letra(c) + (n + 2)
      if (v === null || v === '') return ''
      if (typeof v === 'number') return Number.isFinite(v) ? `<c r="${r}"${fmt ? ` s="${ESTILO[fmt]}"` : ''}><v>${v}</v></c>` : ''
      return typeof v === 'boolean' ? `<c r="${r}" t="b"><v>${v ? 1 : 0}</v></c>` : txt(r, v)
    }).join('')}</row>`)
    Z[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(`${cab}<worksheet ${ns}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${a.colunas.map((c, n) => `<col min="${n + 1}" max="${n + 1}" width="${Math.round((c.larg ?? 150) / 7)}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${a.colunas.map((c, n) => txt(letra(n) + '1', c.nome, 1)).join('')}</row>${L.join('')}</sheetData></worksheet>`)
  })
  return zipSync(Z, { level: 6 })
}

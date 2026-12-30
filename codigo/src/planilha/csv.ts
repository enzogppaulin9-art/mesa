/* CSV do jeito que o Excel em português abre direto em colunas: ponto e vírgula e marca de UTF-8 */
const celula = (v: unknown) => {
  const s = v === undefined || v === null ? '' : String(v)
  // Texto que começa com = + - @ viraria fórmula ao abrir no Excel
  const t = /^[=+@\t\r]/.test(s) || (/^-/.test(s) && !/^-?[\d.,]+%?$/.test(s) && !/^-R\$/.test(s)) ? "'" + s : s
  return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t
}
export const escreverCsv = (cab: string[], L: unknown[][]) => '\ufeff' + [cab, ...L].map(l => l.map(celula).join(';')).join('\r\n')

/** Descobre sozinho se separa por ponto e vírgula, vírgula ou tabulação */
export function lerCsv(s: string, sep?: string): string[][] {
  s = s.replace(/^\ufeff/, '')
  if (!sep) {
    const cab = s.slice(0, 5000).replace(/"(?:[^"]|"")*"/g, '').split(/\r?\n/).slice(0, 10)
    const conta = (c: string) => {
      const N = cab.filter(Boolean).map(l => l.split(c).length - 1)
      return N.length && N[0]! > 0 ? N.filter(n => n === N[0]).length * 100 + N[0]! : 0
    }
    sep = [';', '\t', ','].reduce((a, b) => (conta(b) > conta(a) ? b : a))
  }
  const R: string[][] = []
  let l: string[] = []
  let c = ''
  let aspas = false
  for (let i = 0; i < s.length; i++) {
    const x = s[i]!
    if (aspas) {
      if (x !== '"') c += x
      else if (s[i + 1] === '"') (c += '"'), i++
      else aspas = false
    } else if (x === '"' && !c) aspas = true
    else if (x === sep) l.push(c), (c = '')
    else if (x === '\n' || x === '\r') {
      if (x === '\r' && s[i + 1] === '\n') i++
      R.push([...l, c])
      l = []
      c = ''
    } else c += x
  }
  if (c || l.length) R.push([...l, c])
  return R
}
/** O arquivo pode vir em UTF-8 ou no formato antigo do Windows */
export function textoDe(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b)
  } catch {
    return new TextDecoder('windows-1252').decode(b)
  }
}

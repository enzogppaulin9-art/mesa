/* Um dia é sempre o texto 'AAAA-MM-DD', no fuso do aparelho. Nunca vira data com fuso para ir e voltar,
   e por isso nada pula de dia. O dia vira às 4h da manhã, como no Caderno. */
export type Dia = string

const dois = (n: number) => String(n).padStart(2, '0')
export const isoDe = (d: Date): Dia => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`

export const VIRADA = 4
export const hojeISO = (agora = Date.now()): Dia => {
  const d = new Date(agora)
  d.setHours(d.getHours() - VIRADA)
  return isoDe(d)
}

const partes = (iso: Dia) => iso.split('-').map(Number) as [number, number, number]
/** Meio-dia, para nenhuma mudança de horário de verão trocar o dia */
export const dataDe = (iso: Dia) => {
  const [a, m, d] = partes(iso)
  return new Date(a, m - 1, d, 12)
}
export const montaDia = (a: number, m: number, d: number): Dia | null => {
  const x = new Date(a, m - 1, d, 12)
  return x.getFullYear() === a && x.getMonth() === m - 1 && x.getDate() === d ? isoDe(x) : null
}
export const somaDias = (iso: Dia, n: number): Dia => {
  const [a, m, d] = partes(iso)
  return isoDe(new Date(a, m - 1, d + n, 12))
}
/** Mesmo dia n meses depois; 31 vira o último dia quando o mês é curto */
export const somaMeses = (iso: Dia, n: number, diaDoMes = partes(iso)[2]): Dia => {
  const [a, m] = partes(iso)
  const ultimo = new Date(a, m - 1 + n + 1, 0, 12).getDate()
  return isoDe(new Date(a, m - 1 + n, Math.min(diaDoMes, ultimo), 12))
}
export const diasEntre = (de: Dia, ate: Dia) => {
  const u = (i: Dia) => {
    const [a, m, d] = partes(i)
    return Date.UTC(a, m - 1, d)
  }
  return Math.round((u(ate) - u(de)) / 864e5)
}
export const diaDaSemana = (iso: Dia) => dataDe(iso).getDay()
/** A segunda-feira da semana deste dia */
export const segunda = (iso: Dia): Dia => somaDias(iso, -((diaDaSemana(iso) + 6) % 7))

const fmt = (o: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('pt-BR', o)
  return (iso: Dia) => f.format(dataDe(iso))
}
export const dataCompleta = fmt({ day: '2-digit', month: '2-digit', year: 'numeric' })
export const dataCurta = fmt({ day: '2-digit', month: '2-digit' })
export const semanaLonga = fmt({ weekday: 'long' })
export const mesCurto = (iso: Dia) => fmt({ month: 'short' })(iso).replace('.', '')
export const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** Quarta, 30 de dezembro */
export const dataFalada = (iso: Dia) => `${maiuscula(semanaLonga(iso).replace('-feira', ''))}, ${fmt({ day: 'numeric', month: 'long' })(iso)}`

/** hoje, amanhã, sexta, 15/01 ou 15/01/2028 */
export function diaRelativo(iso: Dia, hoje: Dia): string {
  const n = diasEntre(hoje, iso)
  if (n === 0) return 'hoje'
  if (n === 1) return 'amanhã'
  if (n === -1) return 'ontem'
  if (n > 1 && n < 7) return semanaLonga(iso).replace('-feira', '')
  return iso.slice(0, 4) === hoje.slice(0, 4) || Math.abs(n) < 200 ? dataCurta(iso) : dataCompleta(iso)
}
export const emDias = (iso: Dia, hoje: Dia) => {
  const n = diasEntre(hoje, iso)
  return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n > 1 ? `em ${n} dias` : n === -1 ? 'ontem' : `há ${-n} dias`
}
/** '14:30' vira '14h30'; '14:00' vira '14h' */
export const horaFalada = (h: string) => {
  const [a, m] = h.split(':')
  return `${Number(a)}h${m === '00' ? '' : m}`
}
export const horaDe = (t: number) => {
  const d = new Date(t)
  return `${dois(d.getHours())}:${dois(d.getMinutes())}`
}
export const momento = (t: number) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(t).replace(',', ' às')

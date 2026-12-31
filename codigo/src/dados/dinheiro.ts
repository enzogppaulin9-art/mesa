/* Dinheiro é sempre um número inteiro de centavos, para a soma não errar. */
const F = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const reais = (centavos: number) => F.format(centavos / 100).replace(/\u00a0/g, ' ')
/** Sem os centavos, para onde o espaço é pouco */
export const curto = (centavos: number) => (Math.abs(centavos) < 1e4 ? reais(centavos) : reais(centavos).replace(/,\d\d$/, ''))

/** Lê '1.234,56', '32,5', '1500' e '12.50'. Devolve null se não for um valor. */
export function centavosDe(s: string): number | null {
  const t = s.replace(/[R$\s\u00a0]/gi, '')
  if (!/^\d[\d.]*(,\d{1,2})?$/.test(t)) return null
  // 12.50 é ponto decimal; 1.250 é milhar
  const n = /^\d+\.\d{2}$/.test(t) ? Number(t) : Number(t.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) && n < 1e10 ? Math.round(n * 100) : null
}

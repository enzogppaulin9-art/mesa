/** Sem acento e em minúsculas, com o mesmo tamanho do original: a posição achada aqui vale lá */
export const plano = (s: string) => s.replace(/[\s\S]/g, c => c.normalize('NFD').charAt(0).toLowerCase().charAt(0))
export const quantos = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`

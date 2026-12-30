/* Marca de tempo de cada campo mudado. Sempre cresce, mesmo que o relógio do aparelho atrase,
   e termina com o nome do aparelho para dois aparelhos nunca empatarem. A sincronização compara estes textos. */
let ms = 0
let n = 0

export const novoId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('')

let nome = ''
export function aparelho(): string {
  if (nome) return nome
  try {
    nome = localStorage.getItem('mesa-aparelho') ?? ''
    if (!nome) localStorage.setItem('mesa-aparelho', (nome = novoId().slice(0, 6)))
  } catch {
    nome = novoId().slice(0, 6)
  }
  return nome
}

export function marca(agora = Date.now()): string {
  if (agora > ms) {
    ms = agora
    n = 0
  } else n++
  return `${ms.toString(36).padStart(9, '0')}-${n.toString(36).padStart(4, '0')}-${aparelho()}`
}

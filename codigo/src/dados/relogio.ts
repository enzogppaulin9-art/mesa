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

/** Relógio de um campo. Em linhas de planilha, "*" vale para tudo que não tem o seu */
export const relogioDe = (o: { r?: Record<string, string> } | undefined, campo: string) => o?.r?.[campo] ?? o?.r?.['*'] ?? ''
/** O relógio do que já vem pronto com o app: qualquer mudança de verdade é mais nova */
export const ZERO = '0'
/** Quem fez a mudança e quando */
export const donoDe = (m: string) => m.split('-')[2] ?? ''
export const horaDe = (m: string) => parseInt(m.split('-')[0]!, 36) || 0
/** Nunca marcar algo como mais velho do que uma mudança que já se viu, mesmo com o relógio do aparelho atrasado */
export function segue(m: string) {
  const [a, b] = m.split('-')
  const t = parseInt(a!, 36) || 0
  const k = parseInt(b ?? '', 36) || 0
  if (t > ms || (t === ms && k > n)) {
    ms = t
    n = k
  }
}

export function marca(agora = Date.now()): string {
  if (agora > ms) {
    ms = agora
    n = 0
  } else n++
  return `${ms.toString(36).padStart(9, '0')}-${n.toString(36).padStart(4, '0')}-${aparelho()}`
}

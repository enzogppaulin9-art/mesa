import { useEffect, useState } from 'react'

/** O que a pessoa acabou de escolher vale na hora, sem esperar a gravação voltar do banco.
    Sem isso, duas mudanças muito rápidas partem do mesmo estado antigo e a segunda apaga a primeira */
export function useJa<T>(guardado: T, grava: (x: T) => Promise<boolean>): [T, (x: T) => void] {
  const [meu, poe] = useState<{ x: T } | null>(null)
  const chegou = !!meu && JSON.stringify(meu.x) === JSON.stringify(guardado)
  useEffect(() => {
    if (chegou) poe(null)
  }, [chegou])
  return [
    meu ? meu.x : guardado,
    x => {
      const m = { x }
      poe(m)
      void grava(x).then(foi => foi || poe(k => (k === m ? null : k)))
    },
  ]
}

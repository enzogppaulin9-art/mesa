import { useEffect } from 'react'

/** A cena atrás do app. `calma` nas telas de escrever e nas planilhas: fica só a versão turva */
export function Cena({ calma }: { calma: boolean }) {
  useEffect(() => {
    const r = document.documentElement
    let rolou = false
    const olha = () => {
      // Dois limites, para não piscar quando a rolagem para bem em cima da linha
      const y = scrollY > (rolou ? 24 : 72)
      if (y !== rolou) r.toggleAttribute('data-rolou', (rolou = y))
    }
    olha()
    addEventListener('scroll', olha, { passive: true })
    return () => removeEventListener('scroll', olha)
  }, [])
  return (
    <div className="cena" data-calma={calma || undefined} aria-hidden>
      <i className="turva" />
      <i className="nitida" />
      <i className="veu" />
    </div>
  )
}

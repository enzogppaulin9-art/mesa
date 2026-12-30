import { useState } from 'react'
import { aviso } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { trocar } from '../../app/rota'
import { DIZ, lerLink, ligarPorLink, useSinc } from '../../sync/estado'
import { Botao } from '../../ui/ui'

/** Abriu o link criado em "Ligar outro aparelho". A chave sai do endereço na hora */
export function Ligar({ arg }: { arg: string }) {
  const s = useSinc()
  const [d] = useState(() => {
    if (arg) history.replaceState(null, '', '#/ligar')
    return arg ? lerLink(arg) : null
  })
  const [vai, poe] = useState(false)
  if (!s.pronta) return <Cabeca titulo="Ligar este aparelho" />
  if (!d)
    return (
      <>
        <Cabeca titulo="Ligar este aparelho" />
        <p className="max-w-2xl">Este link chegou incompleto. No outro aparelho, abra Ajustes, toque em “Ligar outro aparelho”, copie o link de novo e abra aqui.</p>
        <Botao className="mt-4" onClick={() => trocar('ajustes')}>
          Abrir Ajustes
        </Botao>
      </>
    )
  return (
    <>
      <Cabeca titulo="Ligar este aparelho" />
      <div className="max-w-2xl">
        <p>
          {s.ligada
            ? 'Este aparelho já sincroniza. Se continuar, ele passa a usar a ligação deste link.'
            : 'A Mesa daqui vai ficar igual à do aparelho que criou este link. O que já existe nos dois é juntado, e antes disso guardo uma cópia de como está.'}
        </p>
        <p className="mt-2">Só continue se foi você quem criou o link.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Botao
            jeito="cheio"
            disabled={vai}
            onClick={async () => {
              poe(true)
              const r = await ligarPorLink(d)
              poe(false)
              if (r) return aviso(r === 'chave' ? 'Este link não vale mais. Crie outro no aparelho que já está ligado.' : DIZ[r])
              aviso('Ligado.')
              trocar('hoje')
            }}
          >
            {vai ? 'Ligando…' : 'Ligar'}
          </Botao>
          <Botao onClick={() => trocar('hoje')}>Agora não</Botao>
        </div>
      </div>
    </>
  )
}

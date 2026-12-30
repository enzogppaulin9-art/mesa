import { LockKeyhole } from 'lucide-react'
import { useState } from 'react'
import { aviso } from '../../app/avisos'
import { tentar, useTranca } from '../../app/tranca'
import { Botao, Rotulo } from '../../ui/ui'

/** No lugar de uma tela protegida, enquanto o PIN não entra */
export function Trancado({ nome }: { nome: string }) {
  const { pronta } = useTranca()
  const [pin, poePin] = useState('')
  const [erro, poeErro] = useState('')
  const [codigo, poeCodigo] = useState(false)
  const [vendo, poeVendo] = useState(false)
  const [letras, poeLetras] = useState(false)
  if (!pronta) return null
  return (
    <form
      className="mx-auto mt-[8vh] grid max-w-xs justify-items-center gap-4 text-center"
      onSubmit={async e => {
        e.preventDefault()
        if (!pin || vendo) return
        poeVendo(true)
        const r = await tentar(pin, codigo)
        poeVendo(false)
        if (r === 'sim') return codigo ? aviso('PIN desligado. Crie outro em Ajustes, se quiser.') : undefined
        poePin('')
        poeErro(typeof r === 'number' ? `Muitas tentativas. Espere ${r > 90 ? `${Math.ceil(r / 60)} minutos` : `${r} segundos`}.` : codigo ? 'Este código não confere.' : 'PIN errado. Tente de novo.')
      }}
    >
      <LockKeyhole size={40} aria-hidden className="text-tinta" />
      <h1 className="text-3xl font-extrabold">{nome}</h1>
      <div className="w-full text-left">
        <Rotulo t={codigo ? 'Código de recuperação' : 'PIN'}>
          <input
            key={String(codigo)}
            autoFocus
            className="campo text-center text-xl!"
            type={codigo ? 'text' : 'password'}
            inputMode={codigo || letras ? 'text' : 'numeric'}
            autoComplete="off"
            autoCapitalize={codigo ? 'characters' : 'off'}
            maxLength={40}
            value={pin}
            onChange={e => (poePin(e.target.value), poeErro(''))}
          />
        </Rotulo>
        <p role="alert" className="mt-1 min-h-6 text-alerta">
          {erro}
        </p>
      </div>
      <Botao type="submit" jeito="cheio" className="w-full" disabled={!pin || vendo}>
        {codigo ? 'Desligar o PIN' : 'Abrir'}
      </Botao>
      {!codigo && (
        <Botao jeito="texto" onClick={() => poeLetras(l => !l)}>
          {letras ? 'Teclado de números' : 'Meu PIN tem letras'}
        </Botao>
      )}
      <Botao jeito="texto" onClick={() => (poeCodigo(c => !c), poePin(''), poeErro(''))}>
        {codigo ? 'Usar o PIN' : 'Esqueci o PIN'}
      </Botao>
    </form>
  )
}

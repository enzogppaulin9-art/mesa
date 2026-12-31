import { useState } from 'react'
import { aviso } from '../../app/avisos'
import { ir } from '../../app/rota'
import { tentar, useTranca } from '../../app/tranca'
import { Botao } from '../../ui/ui'

/** No alto de Dinheiro, Psicóloga e Atendimentos: o que ainda falta para tudo ficar cifrado e legível */
export function AvisoPin() {
  const { outra, antiga, aberta, ligada } = useTranca()
  const [pin, poe] = useState('')
  const [erro, poeErro] = useState('')
  const caixa = 'mb-6 max-w-3xl rounded-2xl bg-marca px-4 py-3'
  if (outra)
    return (
      <form
        className={caixa}
        onSubmit={async e => {
          e.preventDefault()
          if (!pin) return
          const r = await tentar(pin)
          poe('')
          if (r !== 'sim') return poeErro(typeof r === 'number' ? `Muitas tentativas. Espere ${r} segundos.` : 'Não é este. Tente de novo.')
          aviso('Pronto. Agora vale um PIN só.')
        }}
      >
        <p>Parte destes dados veio de outro aparelho, trancada com outro PIN. Digite o PIN que era usado lá, uma vez só.</p>
        <p className="mt-2 flex flex-wrap gap-2">
          <input className="campo max-w-52!" type="password" inputMode="numeric" autoComplete="off" aria-label="PIN do outro aparelho" maxLength={40} value={pin} onChange={e => (poe(e.target.value), poeErro(''))} />
          <Botao type="submit" jeito="pes" disabled={!pin}>
            Abrir
          </Botao>
        </p>
        <p role="alert" className="text-alerta">
          {erro}
        </p>
      </form>
    )
  if (ligada && antiga && aberta)
    return (
      <div className={`${caixa} flex flex-wrap items-center justify-between gap-x-4 gap-y-2`}>
        <span className="flex-[1_1_260px]">O seu PIN só esconde estas telas. Agora ele também pode cifrar os dados.</span>
        <Botao jeito="pes" onClick={() => ir('ajustes')}>
          Ver em Ajustes
        </Botao>
      </div>
    )
  return null
}

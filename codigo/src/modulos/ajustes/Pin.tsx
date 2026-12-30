import { useState } from 'react'
import { aviso } from '../../app/avisos'
import { ir } from '../../app/rota'
import { desligar, fechar, ligar, useTranca } from '../../app/tranca'
import { Botao, Dialogo, Rotulo } from '../../ui/ui'

/** PIN de Dinheiro e Atendimentos, só neste aparelho */
export function Pin() {
  const t = useTranca()
  const [cria, poeCria] = useState(false)
  return (
    <>
      <p>
        {!t.ligada
          ? 'Um PIN esconde Dinheiro e Atendimentos de quem pegar este aparelho. Eles também saem do Hoje, da busca e da lixeira.'
          : t.aberta
            ? 'Ligado e aberto agora. Fecha sozinho quando você fica 5 minutos fora do app.'
            : 'Ligado e fechado. Para trocar ou desligar, abra Dinheiro com o PIN antes.'}{' '}
        Ele esconde as telas, mas não cifra os dados: um arquivo de backup abre sem PIN.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {!t.ligada ? (
          <Botao onClick={() => poeCria(true)}>Criar PIN</Botao>
        ) : t.aberta ? (
          <>
            <Botao onClick={() => (fechar(), aviso('Fechado.'))}>Fechar agora</Botao>
            <Botao onClick={() => poeCria(true)}>Trocar o PIN</Botao>
            <Botao jeito="risco" onClick={() => desligar().then(() => aviso('PIN desligado.'))}>
              Desligar
            </Botao>
          </>
        ) : (
          <Botao onClick={() => ir('dinheiro')}>Abrir Dinheiro</Botao>
        )}
      </div>
      {cria && <Criar aoFechar={() => poeCria(false)} />}
    </>
  )
}
function Criar({ aoFechar }: { aoFechar: () => void }) {
  const [a, poeA] = useState('')
  const [b, poeB] = useState('')
  const [erro, poeErro] = useState('')
  const [cod, poeCod] = useState('')
  const [vendo, poeVendo] = useState(false)
  if (cod)
    return (
      <Dialogo titulo="Guarde este código" aoFechar={aoFechar}>
        <p>Se você esquecer o PIN, só este código abre de novo. Ele não aparece outra vez.</p>
        <p className="my-5 rounded-2xl bg-marca py-5 text-center text-2xl font-bold tracking-wider tabular-nums select-all">{cod}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Botao
            onClick={() =>
              navigator.clipboard?.writeText(cod).then(
                () => aviso('Código copiado.'),
                () => aviso('Não consegui copiar. Anote o código.'),
              )
            }
          >
            Copiar
          </Botao>
          <Botao jeito="cheio" onClick={aoFechar}>
            Já guardei
          </Botao>
        </div>
      </Dialogo>
    )
  const campo = (t: string, v: string, poe: (s: string) => void, foco?: boolean) => (
    <Rotulo t={t}>
      <input data-foco={foco ? '' : undefined} className="campo text-center text-xl!" type="password" inputMode="numeric" autoComplete="new-password" maxLength={40} value={v} onChange={e => (poe(e.target.value), poeErro(''))} />
    </Rotulo>
  )
  return (
    <Dialogo titulo="Criar PIN" aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (a.length < 4) return poeErro('Use pelo menos 4 números ou letras.')
          if (a !== b) return poeErro('Os dois não são iguais.')
          poeVendo(true)
          try {
            poeCod(await ligar(a))
          } catch (x) {
            console.error(x)
            poeErro('Não consegui criar o PIN. Tente de novo.')
          }
          poeVendo(false)
        }}
      >
        {campo('PIN', a, poeA, true)}
        {campo('Repita o PIN', b, poeB)}
        <p role="alert" className="min-h-6 text-alerta">
          {erro}
        </p>
        <Botao type="submit" jeito="cheio" disabled={!a || !b || vendo}>
          Criar
        </Botao>
      </form>
    </Dialogo>
  )
}

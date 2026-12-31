import { useState } from 'react'
import { aviso } from '../../app/avisos'
import { ir } from '../../app/rota'
import { cifrarAgora, desligar, fechar, ligar, podeCifrar, useTranca } from '../../app/tranca'
import { Botao, Dialogo, Rotulo } from '../../ui/ui'

/** PIN de Dinheiro, Psicóloga e Atendimentos, só neste aparelho */
export function Pin() {
  const t = useTranca()
  const [cria, poeCria] = useState(false)
  const [cod, poeCod] = useState('')
  const [vendo, poeVendo] = useState(false)
  return (
    <>
      <p>
        {!t.ligada
          ? 'Um PIN tranca Dinheiro, Psicóloga e Atendimentos: os valores, o que você escreve e os clientes ficam cifrados neste aparelho, no backup e no servidor. Eles também saem do Hoje, da busca e da lixeira.'
          : t.aberta
            ? 'Ligado e aberto agora. Fecha sozinho quando você fica 5 minutos fora do app.'
            : 'Ligado e fechado. Para trocar ou desligar, abra Dinheiro com o PIN antes.'}
        {t.ligada && !t.antiga && ' Os dados ficam cifrados, e o mesmo PIN vale nos seus outros aparelhos ligados. Um gasto lançado com ele fechado é cifrado quando você abrir.'}
      </p>
      {t.antiga && (
        <div className="mt-3 rounded-2xl bg-marca px-4 py-3">
          <p>
            O seu PIN é do tempo em que ele só escondia as telas. {podeCifrar() ? 'Agora ele pode também cifrar os dados. Um código de recuperação novo aparece uma vez: sem ele e sem o PIN, não há como abrir.' : 'Abra Dinheiro com o PIN e volte aqui para cifrar os dados também.'}
          </p>
          {podeCifrar() && (
            <Botao
              jeito="pes"
              className="mt-2"
              disabled={vendo}
              onClick={async () => {
                poeVendo(true)
                try {
                  poeCod(await cifrarAgora())
                } catch (x) {
                  console.error(x)
                  aviso('Não consegui cifrar. Nada mudou.')
                }
                poeVendo(false)
              }}
            >
              {vendo ? 'Cifrando…' : 'Cifrar agora'}
            </Botao>
          )}
        </div>
      )}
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
      {cod && <Codigo cod={cod} aoFechar={() => poeCod('')} />}
    </>
  )
}
function Codigo({ cod, aoFechar }: { cod: string; aoFechar: () => void }) {
  return (
    <Dialogo titulo="Guarde este código" aoFechar={aoFechar}>
      <p>Se você esquecer o PIN, só este código abre os dados. Sem os dois, nem eu consigo recuperar. Ele não aparece outra vez.</p>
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
}
function Criar({ aoFechar }: { aoFechar: () => void }) {
  const [a, poeA] = useState('')
  const [b, poeB] = useState('')
  const [erro, poeErro] = useState('')
  const [cod, poeCod] = useState('')
  const [vendo, poeVendo] = useState(false)
  if (cod) return <Codigo cod={cod} aoFechar={aoFechar} />
  const campo = (t: string, v: string, poe: (s: string) => void, foco?: boolean) => (
    <Rotulo t={t}>
      <input data-foco={foco ? '' : undefined} className="campo text-center text-xl!" type="password" autoComplete="new-password" maxLength={40} value={v} onChange={e => (poe(e.target.value), poeErro(''))} />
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
        <p>Números são práticos. Com 8 letras e números ou mais, fica difícil de adivinhar até para quem conseguir uma cópia dos dados.</p>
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

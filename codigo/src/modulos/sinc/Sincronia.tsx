import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { aviso } from '../../app/avisos'
import { ir } from '../../app/rota'
import { hojeISO, horaDe, momento } from '../../dados/datas'
import { aparelho } from '../../dados/relogio'
import { ouvirElo, pontePronta, useCaderno, type PonteElo } from '../../elo/caderno'
import { quantos } from '../../motor/texto'
import { apagarDoServidor, desligarAparelho, DIZ, ligar, linkDeLigar, listaAparelhos, sincronizar, useSinc } from '../../sync/estado'
import { grandes } from '../../sync/volta'
import { Botao, Dialogo, Seta } from '../../ui/ui'

const TIPO: Record<string, string> = { android: 'Celular ou tablet Android', ios: 'iPhone ou iPad', windows: 'Computador com Windows', mac: 'Mac', outro: 'Outro aparelho' }

/** O que o Caderno deste aparelho deixou para a Mesa ligar; undefined enquanto lê */
export function usePonte() {
  const [p, poe] = useState<PonteElo | null>()
  useEffect(() => {
    const le = () => void pontePronta().then(poe)
    le()
    return ouvirElo(le)
  }, [])
  return p
}
/** Liga pelo Caderno e conta como foi */
export function useLigar() {
  const [ligando, poe] = useState(false)
  const [troca, poeTroca] = useState<PonteElo | null>(null)
  const liga = async (p: PonteElo, trocar = false) => {
    poe(true)
    const r = await ligar(p, trocar)
    poe(false)
    poeTroca(r === 'outra' ? p : null)
    if (r && r !== 'outra') aviso(r === 'chave' ? 'O servidor não reconheceu o Caderno deste aparelho. Ligue o Caderno de novo e volte aqui.' : DIZ[r])
    else if (!r) aviso('Ligado. Faça o mesmo no outro aparelho.')
  }
  const pergunta = troca && (
    <Dialogo titulo="Já há outra cópia" aoFechar={() => poeTroca(null)}>
      <p>O servidor tem uma cópia da Mesa feita com outra chave, que este aparelho não consegue abrir. Isso acontece quando a sincronização do Caderno é desligada e ligada de novo.</p>
      <p className="mt-3">Posso apagar a cópia de lá e pôr no lugar a deste aparelho. O outro aparelho não perde nada: ele junta o que tem quando for ligado.</p>
      <footer className="mt-5 flex flex-wrap justify-end gap-3">
        <Botao onClick={() => poeTroca(null)}>Cancelar</Botao>
        <Botao jeito="cheio" disabled={ligando} onClick={() => liga(troca, true)}>
          Usar a deste aparelho
        </Botao>
      </footer>
    </Dialogo>
  )
  return { ligando, liga, pergunta }
}

export function Sincronia() {
  const s = useSinc()
  const p = usePonte()
  const cad = useCaderno()
  const { ligando, liga, pergunta } = useLigar()
  const [outro, poeOutro] = useState('')
  const [sair, poeSair] = useState<'aparelho' | 'servidor' | null>(null)
  const nGrandes = useLiveQuery(() => grandes(), []) ?? 0
  if (!s.pronta || p === undefined) return null
  if (!s.ligada)
    return (
      <>
        <p>
          Deixa a Mesa igual no celular, no tablet e no computador. Os dados passam por uma cópia cifrada no mesmo servidor que o seu Caderno já usa; só os seus aparelhos têm a chave.
        </p>
        {p ? (
          <Botao jeito="cheio" className="mt-3" disabled={ligando} onClick={() => liga(p)}>
            {ligando ? 'Ligando…' : 'Ligar este aparelho'}
          </Botao>
        ) : (
          <>
            <p className="mt-2">
              {cad?.mats.length && !cad.ligado
                ? 'Falta um passo: o Caderno deste aparelho ainda não está sincronizando. Ligue nos Ajustes dele e volte aqui.'
                : 'Falta um passo: a Mesa usa a ligação do Caderno. Abra o Caderno uma vez neste aparelho, confira se ele está sincronizando e volte aqui.'}{' '}
              Se este aparelho não tem o Caderno, abra aqui o link que a Mesa do outro aparelho cria em “Ligar outro aparelho”.
            </p>
            <Botao className="mt-3" onClick={() => ir('faculdade/ajustes')}>
              Abrir os Ajustes do Caderno
            </Botao>
          </>
        )}
        {pergunta}
      </>
    )
  const em = s.ult ? (hojeISO(s.ult) === hojeISO() ? `às ${horaDe(s.ult)}` : `em ${momento(s.ult)}`) : ''
  return (
    <>
      <p role="status">
        {s.erro
          ? DIZ[s.erro]
          : s.roda
            ? 'Conferindo com o servidor…'
            : s.falta
              ? `${quantos(s.falta, 'mudança vai', 'mudanças vão')} em alguns segundos.`
              : em
                ? `Tudo igual ao servidor, conferido ${em}.`
                : 'Ligada. Confiro assim que der.'}
        {s.erro && s.falta > 0 && ` ${quantos(s.falta, 'mudança espera', 'mudanças esperam')} aqui.`}
      </p>
      {nGrandes > 0 && <p className="mt-2 text-ink2">{quantos(nGrandes, 'arquivo passa', 'arquivos passam')} de 5 MB e {nGrandes === 1 ? 'fica' : 'ficam'} só no aparelho onde foi posto. Eles vão no backup.</p>}
      {s.cheio && <p className="mt-2 text-alerta">O espaço para arquivos no servidor acabou. Os textos continuam indo; as imagens novas ficam só neste aparelho.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {s.erro === 'chave' && p ? (
          <Botao jeito="cheio" disabled={ligando} onClick={() => liga(p)}>
            Ligar de novo
          </Botao>
        ) : (
          <Botao jeito="cheio" disabled={s.roda} onClick={() => sincronizar(true)}>
            Sincronizar agora
          </Botao>
        )}
        {s.erro === 'pausado' && s.url && (
          <a href={s.url} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center rounded-xl bg-suave px-4 font-semibold hover:bg-forte">
            Abrir o caderno online
          </a>
        )}
        <Botao onClick={async () => poeOutro(await linkDeLigar())}>Ligar outro aparelho</Botao>
      </div>
      <Aparelhos />
      <div className="mt-2 flex flex-wrap gap-x-2">
        <Botao jeito="risco" onClick={() => poeSair('aparelho')}>
          Desligar deste aparelho
        </Botao>
        <Botao jeito="risco" onClick={() => poeSair('servidor')}>
          Apagar a cópia do servidor
        </Botao>
      </div>
      {outro && (
        <Dialogo titulo="Ligar outro aparelho" aoFechar={() => poeOutro('')}>
          <p>
            <b className="font-semibold">Se ele já tem o Caderno sincronizando,</b> não precisa de link: abra a Mesa nele, entre em Ajustes e toque em “Ligar este aparelho”.
          </p>
          <p className="mt-3">
            <b className="font-semibold">Se não tem,</b> copie este link e abra no outro aparelho. Ele leva a chave dos seus dados: não mande para mais ninguém.
          </p>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Botao
              jeito="cheio"
              onClick={() =>
                navigator.clipboard?.writeText(outro).then(
                  () => (aviso('Link copiado.'), poeOutro('')),
                  () => aviso('Não consegui copiar.'),
                )
              }
            >
              Copiar o link
            </Botao>
          </div>
        </Dialogo>
      )}
      {sair && (
        <Dialogo titulo={sair === 'aparelho' ? 'Desligar deste aparelho?' : 'Apagar a cópia do servidor?'} aoFechar={() => poeSair(null)}>
          <p>
            {sair === 'aparelho'
              ? 'Nada é apagado aqui nem nos outros aparelhos. O que você mudar aqui deixa de ir para eles, até ligar de novo.'
              : 'A cópia cifrada da Mesa sai do servidor, e todos os aparelhos param de sincronizar. Nada é apagado neles, e o Caderno não muda.'}
          </p>
          <footer className="mt-5 flex justify-end gap-3">
            <Botao onClick={() => poeSair(null)}>Cancelar</Botao>
            <Botao
              jeito="cheio"
              onClick={async () => {
                try {
                  await (sair === 'aparelho' ? desligarAparelho() : apagarDoServidor())
                  aviso(sair === 'aparelho' ? 'Desligado. Está tudo guardado aqui.' : 'Cópia apagada. Está tudo guardado nos aparelhos.')
                } catch {
                  aviso('Não consegui falar com o servidor. Tente de novo.')
                }
                poeSair(null)
              }}
            >
              {sair === 'aparelho' ? 'Desligar' : 'Apagar'}
            </Botao>
          </footer>
        </Dialogo>
      )}
      {pergunta}
    </>
  )
}
function Aparelhos() {
  const [r, poe] = useState<Awaited<ReturnType<typeof listaAparelhos>> | 'erro'>()
  return (
    <details className="mt-3" onToggle={e => e.currentTarget.open && listaAparelhos().then(poe, () => poe('erro'))}>
      <summary className="flex min-h-11 items-center font-semibold">Aparelhos ligados<Seta /></summary>
      {r === 'erro' ? (
        <p className="text-ink2">Não consegui ver agora.</p>
      ) : (
        r && (
          <>
            <ul>
              {r.L.map(a => (
                <li key={a.ap} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 border-b border-linha py-1.5 last:border-0">
                  <span>
                    {TIPO[a.tipo] ?? TIPO.outro}
                    {a.ap === aparelho() && ' (este)'}
                  </span>
                  <span className="text-[14.5px] text-ink2">{momento(a.visto)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[14.5px] text-ink2">O servidor usa {Math.max(1, Math.round(r.bytes / 1048576)).toLocaleString('pt-BR')} de 500 MB, contando o Caderno.</p>
          </>
        )
      )}
    </details>
  )
}

import { fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { ir } from '../../app/rota'
import { momento } from '../../dados/datas'
import { aparelho, donoDe, horaDe } from '../../dados/relogio'
import { useCaderno } from '../../elo/caderno'
import { Botao, Lista, Nada } from '../../ui/ui'
import { resolver, useConflitos, usarOutra, type Visto } from './conflitos'

export function Conflitos() {
  const mats = useCaderno()?.mats ?? []
  const L = useConflitos(mats)
  if (!L) return <Cabeca titulo="Conflitos" />
  return (
    <>
      <Cabeca titulo="Conflitos" sobre="O mesmo item mudou em dois aparelhos antes de eles se falarem. Fica a mudança mais nova, e a outra espera aqui." />
      <div className="max-w-3xl">
        {L.length > 1 && (
          <Botao className="mb-3" onClick={() => fazer(resolver(L.map(v => v.c)), 'Tudo ficou como está.')}>
            Está tudo certo assim
          </Botao>
        )}
        {L.length ? <Lista L={L} passo={20} item={v => <Um key={v.c.id} v={v} />} /> : <Nada>Nenhum. Quando algo mudar em dois aparelhos ao mesmo tempo, aparece aqui.</Nada>}
      </div>
    </>
  )
}
function Um({ v: { c, nome, onde, campo, fica, outro, trancado, abre } }: { v: Visto }) {
  const dono = donoDe(c.de) === aparelho() ? 'neste aparelho' : 'em outro aparelho'
  const certo = (t: string) => (
    <Botao onClick={() => fazer(resolver([c]), 'Resolvido.')}>
      {t}
    </Botao>
  )
  return (
    <li className="border-b border-linha py-4 last:border-0">
      <h2 className="font-sans text-[17px] font-bold wrap-anywhere">{nome}</h2>
      <p className="text-[14.5px] text-ink2">{campo ? `${onde}, ${campo.toLocaleLowerCase('pt-BR')}` : onde}</p>
      {trancado ? (
        <Botao className="mt-2" onClick={() => ir(abre!)}>
          Abrir com o PIN
        </Botao>
      ) : c.tipo === 'campo' ? (
        <>
          <dl className="mt-2 grid gap-x-8 gap-y-2 sm:grid-cols-2">
            <div className="rounded-xl bg-suave px-3.5 py-2.5">
              <dt className="text-[14.5px] text-ink2">Está valendo</dt>
              <dd className="line-clamp-6 whitespace-pre-line wrap-anywhere">{fica}</dd>
            </div>
            <div className="rounded-xl border border-linha px-3.5 py-2.5">
              <dt className="text-[14.5px] text-ink2">
                A outra, feita {dono} em {momento(horaDe(c.de))}
              </dt>
              <dd className="line-clamp-6 whitespace-pre-line wrap-anywhere">{outro}</dd>
            </div>
          </dl>
          <p className="mt-3 flex flex-wrap gap-2">
            {certo('Está certo assim')}
            <Botao onClick={() => fazer(usarOutra(c), 'Trocado.')}>Usar a outra</Botao>
          </p>
        </>
      ) : c.tipo === 'trecho' ? (
        <>
          <p className="mt-1">O mesmo trecho foi escrito nos dois. As duas versões estão na página, uma embaixo da outra: apague a que não quer.</p>
          <p className="mt-3 flex flex-wrap gap-2">
            <Botao onClick={() => ir(abre!)}>Abrir a página</Botao>
            {certo('Já resolvi')}
          </p>
        </>
      ) : (
        <>
          <p className="mt-1">Foi excluído em um aparelho e mudado em outro. Voltou, para a mudança não se perder.</p>
          <p className="mt-3 flex flex-wrap gap-2">
            {certo('Deixar aqui')}
            <Botao onClick={() => fazer(usarOutra(c), 'Foi para a lixeira.')}>Excluir de novo</Botao>
          </p>
        </>
      )}
    </li>
  )
}

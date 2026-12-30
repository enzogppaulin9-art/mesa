import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type ReactNode } from 'react'
import { entrarNova, instalar, procurar, useAparelho } from '../../app/aparelho'
import { aviso, fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { ir } from '../../app/rota'
import { emTelaCheia, poeReserva, useReserva } from '../../app/teclado'
import { poeTema, useTema, type Tema } from '../../app/tema'
import { espacoAnexos, tamanho } from '../../dados/arquivos'
import { bd, leConf } from '../../dados/banco'
import { ErroCopia, copiaDaFoto, destrancar, lerCopia, PrecisaSenha, restaurar, type Copia, type Lida } from '../../dados/copia'
import { momento } from '../../dados/datas'
import { useCaderno } from '../../elo/caderno'
import { quantos } from '../../motor/texto'
import { Botao, Dialogo, Escolha, Rotulo, Seta } from '../../ui/ui'
import { useAjuste } from '../nucleo/ganchos'
import { poeAjuste } from '../nucleo/modulo'
import { Sincronia } from '../sinc/Sincronia'
import { salvarBackup } from './backup'
import { Pin } from './Pin'

const Parte = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="border-t border-linha py-6 first:border-0 first:pt-0">
    <h2 className="mb-2 text-xl font-bold">{titulo}</h2>
    {children}
  </section>
)

export function Ajustes() {
  const { instala, instalado, nova } = useAparelho()
  const tema = useTema()
  const cad = useCaderno()
  const [ocupado, poeOcupado] = useState('')
  const [lida, poeLida] = useState<(Lida & { nome: string }) | null>(null)
  const [fechada, poeFechada] = useState<Fechada | null>(null)
  const [senha, poeSenha] = useState(false)
  const [dizVersao, poeVersao] = useState('')
  const anexos = useLiveQuery(() => espacoAnexos(), [])
  const reserva = useReserva()
  const atende = useAjuste('atendimentos', { ligado: false })
  const ultima = useLiveQuery(() => leConf<number>('ultimaCopia'), [])
  const fotos = useLiveQuery(async () => (await bd.fotos.orderBy('quando').reverse().toArray()).map(({ dados: _, ...f }) => f), [])
  const [espaco, poeEspaco] = useState<{ usado: number; guarda: boolean } | null>(null)
  useEffect(() => {
    Promise.all([navigator.storage?.estimate?.(), navigator.storage?.persisted?.()]).then(
      ([e, p]) => poeEspaco({ usado: e?.usage ?? 0, guarda: !!p }),
      () => {},
    )
  }, [])

  const salvar = async (s?: string) => {
    poeOcupado('salvar')
    aviso(await salvarBackup(s))
    poeOcupado('')
  }
  const mostrar = async (l: Lida & { nome: string }) => {
    // Dinheiro e Atendimentos cifrados com um PIN que não é o que está aberto aqui
    if (await destrancar(l.copia)) return poeLida(l)
    poeFechada({ diz: 'pin', abre: async s => ((await destrancar(l.copia, s)) ? (poeLida(l), true) : false), pula: () => poeLida(l) })
  }
  const abrirArquivo = async (f: File | undefined) => {
    if (!f) return
    try {
      await mostrar({ ...lerCopia(new Uint8Array(await f.arrayBuffer())), nome: f.name })
    } catch (e) {
      if (e instanceof PrecisaSenha)
        return poeFechada({
          diz: 'senha',
          abre: async s => {
            const z = await e.abrir(s)
            if (z) await mostrar({ ...lerCopia(z), nome: f.name })
            return !!z
          },
        })
      aviso(e instanceof ErroCopia ? e.message : 'Não consegui ler este arquivo.')
    }
  }
  const aplicar = async (c: Copia, modo: 'juntar' | 'trocar') => {
    try {
      const n = await restaurar(c, modo, lida?.arquivos)
      const antes = await bd.fotos.orderBy('quando').reverse().filter(f => f.motivo === 'antes').first()
      aviso(n ? `Pronto: ${quantos(n, 'item mudou', 'itens mudaram')}.` : 'Tudo já estava igual ou mais novo aqui.', n && antes && Date.now() - antes.quando < 6e4 ? 'Desfazer' : undefined, async () => antes && restaurar(await copiaDaFoto(antes), 'trocar'))
    } catch (e) {
      console.error(e)
      aviso('Não consegui restaurar. Nada mudou.')
    }
    poeLida(null)
  }

  return (
    <>
      <Cabeca titulo="Ajustes" />
      <div className="max-w-2xl">
        <Parte titulo="Tema">
          <Escolha<Tema>
            rotulo="Tema"
            valor={tema}
            muda={poeTema}
            opcoes={[
              ['sistema', 'Automático'],
              ['claro', 'Claro'],
              ['escuro', 'Escuro'],
            ]}
          />
        </Parte>

        <Parte titulo="Sincronização">
          <Sincronia />
        </Parte>

        <Parte titulo="Atendimentos">
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="size-6 flex-none accent-(--azul)" checked={!!atende?.ligado} onChange={e => fazer(poeAjuste('atendimentos', { ligado: e.target.checked }))} />
            <span>Mostrar a agenda de clientes e serviços no menu</span>
          </label>
          <p className="mt-1 text-ink2">Desligar só esconde: horários, clientes e serviços continuam guardados.</p>
        </Parte>

        <Parte titulo="PIN">
          <Pin />
        </Parte>

        <Parte titulo="Backup">
          <p>
            {ultima ? `O último foi em ${momento(ultima)}.` : 'Você ainda não salvou nenhum.'} O arquivo leva tudo da Mesa e uma cópia do Caderno. Guarde-o fora deste aparelho, como no Google Drive.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Botao
              jeito="cheio"
              disabled={!!ocupado}
              onClick={() => salvar()}
            >
              {ocupado === 'salvar' ? 'Preparando…' : 'Salvar backup'}
            </Botao>
            <Botao disabled={!!ocupado} onClick={() => poeSenha(true)}>
              Salvar com senha
            </Botao>
            <label className="relative inline-flex min-h-11 items-center rounded-xl bg-suave px-4 font-semibold hover:bg-forte has-focus-visible:outline-3 has-focus-visible:outline-tinta">
              Restaurar de um arquivo
              <input
                type="file"
                className="absolute inset-0 cursor-pointer opacity-0"
                onChange={e => {
                  abrirArquivo(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
          </div>
          {!!fotos?.length && (
            <details className="mt-4">
              <summary className="flex min-h-11 items-center font-semibold">Voltar a um dia anterior<Seta /></summary>
              <p className="text-ink2">A Mesa guarda sozinha uma cópia por dia, dos últimos 7 dias de uso, neste aparelho.</p>
              <ul className="mt-2">
                {fotos.map(f => (
                  <li key={f.id} className="flex items-center justify-between gap-3 border-b border-linha py-1.5 last:border-0">
                    <span>
                      {momento(f.quando)}
                      <span className="block text-[14.5px] text-ink2">
                        {quantos(f.itens, 'item', 'itens')}
                        {f.motivo === 'antes' && ', antes de restaurar ou importar'}
                      </span>
                    </span>
                    <Botao
                      onClick={async () => {
                        const x = await bd.fotos.get(f.id)
                        if (x) await mostrar({ copia: await copiaDaFoto(x), ruins: 0, temCaderno: false, arquivos: new Map(), nome: momento(f.quando) })
                      }}
                    >
                      Voltar
                    </Botao>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </Parte>

        <Parte titulo="Caderno">
          <p>
            {cad?.mats.length
              ? `Ligado: ${quantos(cad.mats.length, 'matéria', 'matérias')} e ${quantos(cad.notas, 'nota', 'notas')}. Visto por último em ${momento(cad.em)}.`
              : 'O Caderno deste navegador ainda está vazio. Se as suas notas já aparecem no Caderno instalado, ele foi instalado por outro navegador: instale a Mesa por aquele mesmo.'}
          </p>
          {!!cad?.mats.length && !cad.ligado && <p className="mt-2">Ele ainda não está ligado ao caderno online neste aparelho. Ligue nos Ajustes do Caderno.</p>}
          <Botao className="mt-3" onClick={() => ir('faculdade')}>
            Abrir o Caderno
          </Botao>
        </Parte>

        <Parte titulo="Este aparelho">
          <p>
            {instalado ? 'A Mesa está instalada.' : instala ? 'A Mesa pode ser instalada e abrir pelo ícone.' : 'Para instalar, abra o menu do navegador e toque em “Adicionar à tela inicial” ou “Instalar”.'}
            {espaco && ` Os dois apps juntos ocupam ${(espaco.usado / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB.`}
            {!!anexos && ` As imagens e os arquivos das páginas ocupam ${tamanho(anexos)}.`}
            {espaco && (espaco.guarda ? ' O navegador prometeu não apagar estes dados quando faltar espaço.' : ' O navegador ainda não garantiu guardar estes dados se faltar espaço; instalar o app ajuda.')}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {instala && !instalado && (
              <Botao jeito="cheio" onClick={() => instalar()}>
                Instalar
              </Botao>
            )}
            <Botao onClick={() => ir('lixeira')}>Lixeira</Botao>
          </div>
          {emTelaCheia() && (
            <label className="mt-4 flex min-h-11 items-center gap-3">
              <input type="checkbox" className="size-6 flex-none accent-(--azul)" checked={reserva} onChange={e => poeReserva(e.target.checked)} />
              <span>O teclado cobre o que eu escrevo. Reservar espaço para ele.</span>
            </label>
          )}
        </Parte>

        <Parte titulo="Versão">
          <p role="status">{dizVersao || (nova ? 'Há uma versão nova pronta para entrar.' : `Versão de ${__FEITO__}. As novas são baixadas sozinhas quando há internet.`)}</p>
          <Botao
            className="mt-3"
            disabled={ocupado === 'versao'}
            onClick={async () => {
              if (nova) return entrarNova()
              poeOcupado('versao')
              poeVersao('Procurando uma versão nova…')
              const r = await procurar(true)
              poeOcupado('')
              if (r === 'nova') {
                poeVersao('Atualizando…')
                return entrarNova()
              }
              poeVersao(r === 'mesma' ? 'Você já está na versão mais nova.' : 'Não consegui procurar agora. Confira a internet e tente de novo.')
            }}
          >
            {nova ? 'Atualizar agora' : 'Procurar atualização'}
          </Botao>
        </Parte>

        <section className="hidden border-t border-linha py-6 md:block">
          <h2 className="mb-2 text-xl font-bold">Atalhos do teclado</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5">
            {[
              ['Ctrl + K', 'Buscar ou guardar'],
              ['N', 'Capturar'],
              ['1 a 4', 'Hoje, Tarefas, Faculdade e Páginas'],
            ].map(([k, t]) => (
              <div key={k} className="contents">
                <dt className="font-semibold">{k}</dt>
                <dd>{t}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      {senha && (
        <ComSenha
          aoFechar={() => poeSenha(false)}
          salvar={s => {
            poeSenha(false)
            void salvar(s)
          }}
        />
      )}
      {fechada && !lida && <Destrancar key={fechada.diz} f={fechada} aoFechar={() => poeFechada(a => (a === fechada ? null : a))} />}
      {lida && <Restaurar l={lida} aplicar={aplicar} aoFechar={() => poeLida(null)} />}
    </>
  )
}

interface Fechada {
  diz: 'pin' | 'senha'
  abre: (s: string) => Promise<boolean>
  pula?: () => void
}
function Destrancar({ f, aoFechar }: { f: Fechada; aoFechar: () => void }) {
  const [s, poe] = useState('')
  const [erro, poeErro] = useState('')
  const [vendo, poeVendo] = useState(false)
  return (
    <Dialogo titulo={f.diz === 'senha' ? 'Backup com senha' : 'Backup com PIN'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (!s || vendo) return
          poeVendo(true)
          try {
            if (await f.abre(s)) return aoFechar()
            poeErro(f.diz === 'senha' ? 'A senha não confere.' : 'Não confere. Tente de novo.')
          } catch (x) {
            poeErro(x instanceof ErroCopia ? x.message : 'Não consegui ler este arquivo.')
          }
          poeVendo(false)
        }}
      >
        {f.diz === 'pin' && <p>Dinheiro e Atendimentos estão cifrados nesta cópia. Digite o PIN que valia quando ela foi feita, ou o código de recuperação daquele PIN.</p>}
        <Rotulo t={f.diz === 'senha' ? 'Senha deste backup' : 'PIN ou código'}>
          <input data-foco className="campo" type={f.diz === 'senha' ? 'password' : 'text'} autoComplete="off" maxLength={200} value={s} onChange={e => (poe(e.target.value), poeErro(''))} />
        </Rotulo>
        <p role="alert" className="min-h-6 text-alerta">
          {erro}
        </p>
        <footer className="flex flex-wrap justify-end gap-2">
          {f.pula && <Botao onClick={() => (f.pula!(), aoFechar())}>Restaurar sem eles</Botao>}
          <Botao type="submit" jeito="cheio" disabled={!s || vendo}>
            {vendo ? 'Abrindo…' : 'Abrir'}
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}
function ComSenha({ salvar, aoFechar }: { salvar: (s: string) => void; aoFechar: () => void }) {
  const [a, poeA] = useState('')
  const [b, poeB] = useState('')
  const [erro, poeErro] = useState('')
  return (
    <Dialogo titulo="Backup com senha" aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={e => {
          e.preventDefault()
          if (a.length < 8) return poeErro('Use pelo menos 8 letras ou números.')
          if (a !== b) return poeErro('As duas não são iguais.')
          salvar(a)
        }}
      >
        <p>O arquivo inteiro sai cifrado, com o Caderno junto. Sem a senha, ninguém abre, nem você: anote em um lugar seguro.</p>
        <Rotulo t="Senha">
          <input data-foco className="campo" type="password" autoComplete="new-password" maxLength={200} value={a} onChange={e => (poeA(e.target.value), poeErro(''))} />
        </Rotulo>
        <Rotulo t="Repita a senha">
          <input className="campo" type="password" autoComplete="new-password" maxLength={200} value={b} onChange={e => (poeB(e.target.value), poeErro(''))} />
        </Rotulo>
        <p role="alert" className="min-h-6 text-alerta">
          {erro}
        </p>
        <footer className="flex justify-end">
          <Botao type="submit" jeito="cheio" disabled={!a || !b}>
            Salvar backup
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

function Restaurar({ l, aplicar, aoFechar }: { l: Lida & { nome: string }; aplicar: (c: Copia, m: 'juntar' | 'trocar') => void; aoFechar: () => void }) {
  const [modo, poe] = useState<'juntar' | 'trocar'>('juntar')
  const aqui = useLiveQuery(async () => Promise.all([bd.tarefas.count(), bd.entrada.count(), bd.paginas.count(), bd.linhas.count()]), [])
  const { tarefas, entrada, paginas, linhas } = l.copia.dados
  return (
    <Dialogo titulo="Restaurar" aoFechar={aoFechar}>
      <p className="wrap-anywhere">
        <b className="font-semibold">{l.nome}</b>
        {l.copia.feito > 0 && `, de ${momento(l.copia.feito)}`}
      </p>
      <table className="mt-3 w-full text-left tabular-nums">
        <thead>
          <tr className="border-b border-linha">
            <th className="py-1.5 font-semibold"></th>
            <th className="font-semibold">Na cópia</th>
            <th className="font-semibold">Aqui agora</th>
          </tr>
        </thead>
        <tbody>
          {[
            ['Tarefas', tarefas.length, aqui?.[0]],
            ['Entrada', entrada.length, aqui?.[1]],
            ['Páginas e planilhas', paginas.length, aqui?.[2]],
            ['Linhas de planilhas', linhas.length, aqui?.[3]],
          ].map(([n, a, b]) => (
            <tr key={n} className="border-b border-linha">
              <th className="py-1.5 font-normal">{n}</th>
              <td>{a}</td>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {l.ruins > 0 && <p className="mt-3 text-alerta">{quantos(l.ruins, 'item está com defeito e fica', 'itens estão com defeito e ficam')} de fora.</p>}
      <Escolha
        rotulo="Como restaurar"
        className="mt-5"
        valor={modo}
        muda={poe}
        opcoes={[
          ['juntar', 'Juntar'],
          ['trocar', 'Trocar tudo'],
        ]}
      />
      <p className="mt-2 min-h-12">{modo === 'juntar' ? 'Nada daqui some. Se um item está nos dois lados, fica o mais novo.' : 'Fica só o que está na cópia. O que existe aqui e não está nela sai.'} Antes, a Mesa guarda uma cópia de como está agora.</p>
      {l.temCaderno && <p className="mt-2 text-ink2">O arquivo também tem uma cópia do Caderno (caderno.zip). Ela não é restaurada por aqui: as notas dele voltam pela ligação com o caderno online.</p>}
      <footer className="mt-5 flex justify-end gap-3">
        <Botao onClick={aoFechar}>Cancelar</Botao>
        <Botao jeito="cheio" onClick={() => aplicar(l.copia, modo)}>
          Restaurar
        </Botao>
      </footer>
    </Dialogo>
  )
}

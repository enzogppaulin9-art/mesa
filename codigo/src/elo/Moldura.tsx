import { ChevronLeft } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTema, useTemaVisto } from '../app/tema'
import { ir } from '../app/rota'
import { Botao } from '../ui/ui'
import { useCaderno } from './caderno'

/* O Caderno de verdade, aberto dentro da Mesa. É o mesmo app da pasta ao lado, com o mesmo banco.
   A moldura carrega uma vez, por trás, e fica: assim o resumo e a sincronização dele se atualizam sozinhos,
   e entrar em Faculdade é na hora. */
const PASTA = '../caderno/'
const ESPERA = 12000

let janela: Window | null = null
let pronto = false
const pedidos = new Map<number, (z: { zip: Blob | null; faltou: number }) => void>()
let n = 0

/** Pede ao Caderno o .zip dele, para ir dentro do backup. null se ele não estiver aberto por trás */
export function copiaDoCaderno(): Promise<{ zip: Blob | null; faltou: number }> {
  if (!janela || !pronto) return Promise.resolve({ zip: null, faltou: 0 })
  return new Promise(ok => {
    const k = ++n
    const t = setTimeout(() => {
      pedidos.delete(k)
      ok({ zip: null, faltou: 0 })
    }, 60000)
    pedidos.set(k, z => {
      clearTimeout(t)
      pedidos.delete(k)
      ok(z)
    })
    janela!.postMessage({ elo: 'copia', n: k }, location.origin)
  })
}

export function Moldura({ visivel, arg }: { visivel: boolean; arg: string }) {
  const r = useRef<HTMLIFrameElement>(null)
  const [ligar, poeLigar] = useState(visivel)
  const [estado, poe] = useState<'abrindo' | 'pronto' | 'antigo' | 'falta'>('abrindo')
  const [vez, poeVez] = useState(0)
  const inicio = useRef(arg || 'hoje')
  const tema = useTema()
  const visto = useTemaVisto()
  const resumo = useCaderno()

  // Quem nunca pôs nada no Caderno deste navegador não precisa dele carregado por trás
  const temCaderno = !!resumo && resumo.notas + resumo.mats.length > 0
  useEffect(() => {
    if (visivel) return poeLigar(true)
    if (ligar) return
    const t = setTimeout(() => poeLigar(true), temCaderno ? 1500 : 4000)
    return () => clearTimeout(t)
  }, [visivel, ligar, temCaderno])

  const vestir = () => {
    try {
      const h = r.current?.contentDocument?.documentElement
      if (!h) return
      if (tema === 'sistema') delete h.dataset.theme
      else h.dataset.theme = visto
    } catch {}
  }
  useEffect(vestir, [tema, visto, estado])

  useEffect(() => {
    const ouve = (e: MessageEvent) => {
      if (e.origin !== location.origin || !r.current || e.source !== r.current.contentWindow) return
      if (e.data?.elo === 'pronto') {
        janela = r.current.contentWindow
        pronto = true
        poe('pronto')
        vestir()
      } else if (e.data?.elo === 'voltar') ir('hoje')
      else if (e.data?.elo === 'copia') pedidos.get(e.data.n)?.(e.data)
    }
    addEventListener('message', ouve)
    return () => removeEventListener('message', ouve)
  })

  // Por trás, o Caderno não pode tomar o teclado: se tomar, ele volta para onde a pessoa estava escrevendo
  useEffect(() => {
    if (visivel) {
      if (estado !== 'abrindo') r.current?.contentWindow?.focus()
      return
    }
    let onde = document.activeElement
    const entra = (e: FocusEvent) => {
      if (e.target !== r.current) onde = e.target as Element
    }
    const sai = () => {
      if (!r.current || document.activeElement !== r.current) return
      r.current.blur()
      focus()
      if (onde instanceof HTMLElement && onde.isConnected) onde.focus({ preventScroll: true })
    }
    sai()
    document.addEventListener('focusin', entra)
    addEventListener('blur', sai)
    return () => {
      document.removeEventListener('focusin', entra)
      removeEventListener('blur', sai)
    }
  }, [visivel, estado])

  // Uma versão antiga do Caderno não avisa que está pronta, mas funciona: ganha a barra de voltar da própria Mesa
  useEffect(() => {
    if (!ligar || estado !== 'abrindo') return
    const a = Date.now()
    const t = setInterval(() => {
      let tem = false
      try {
        const d = r.current?.contentDocument
        tem = !!d?.querySelector('#lateral') && !d.body.classList.contains('abrindo')
      } catch {}
      if (tem && Date.now() - a > 2500) poe('antigo')
      else if (!tem && Date.now() - a > ESPERA) poe('falta')
    }, 400)
    return () => clearInterval(t)
  }, [ligar, estado, vez])

  // #/faculdade/nota-x abre a nota x lá dentro, e o endereço volta a ser só #/faculdade
  useEffect(() => {
    if (!visivel || !arg) return
    if (estado === 'pronto' || estado === 'antigo') {
      // Endereço inteiro: só com '#', o navegador contaria a partir da Mesa e abriria a Mesa dentro dela mesma
      const l = r.current?.contentWindow?.location
      l?.replace(l.href.split('#')[0] + '#' + arg)
    }
    if (estado === 'abrindo') {
      if (!ligar) inicio.current = arg
      else return
    }
    history.replaceState(null, '', '#/faculdade')
    dispatchEvent(new HashChangeEvent('hashchange'))
  }, [visivel, arg, estado, ligar])

  if (!ligar) return null
  const barra = estado !== 'pronto'
  return (
    <section aria-label="Caderno da faculdade" inert={!visivel} className={`fixed inset-x-0 top-0 bottom-(--teclado) z-20 flex flex-col bg-papel ${visivel ? '' : 'invisible -z-10'}`}>
      {barra && (
        <div className="flex min-h-12 items-center gap-2 bg-pes px-2">
          <button type="button" onClick={() => ir('hoje')} className="flex min-h-11 items-center gap-1 rounded-xl px-3 font-bold hover:bg-pes2">
            <ChevronLeft size={20} aria-hidden />
            Mesa
          </button>
          {estado === 'abrindo' && <span role="status">Abrindo o Caderno…</span>}
        </div>
      )}
      {estado === 'falta' ? (
        <div className="mx-auto max-w-xl px-6 py-12">
          <h1 className="text-3xl font-bold">O Caderno ainda não está neste navegador</h1>
          <p className="mt-3">
            {navigator.onLine
              ? 'Ele não respondeu. Espere um instante e tente de novo.'
              : 'Você está sem internet. Conecte uma vez para ele ser guardado neste aparelho; depois disso, abre sempre.'}
          </p>
          <p className="mt-5">
            <Botao
              jeito="cheio"
              onClick={() => {
                poe('abrindo')
                poeVez(v => v + 1)
              }}
            >
              Tentar de novo
            </Botao>
          </p>
        </div>
      ) : (
        <iframe key={vez} ref={r} title="Caderno" src={`${PASTA}#${inicio.current}`} onLoad={vestir} allow="clipboard-write; fullscreen" className="min-h-0 w-full flex-1 border-0" />
      )}
    </section>
  )
}

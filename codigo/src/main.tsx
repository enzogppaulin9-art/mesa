import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { registrar } from './app/aparelho'
import { comecarTranca } from './app/tranca'
import { abrirCaptura } from './app/janelas'
import { barra } from './app/tema'
import { ligarTeclado } from './app/teclado'
import { bd } from './dados/banco'
import { fotoDoDia } from './dados/copia'
import { limparAnexos } from './dados/arquivos'
import { limparLixo } from './dados/lixeira'
import { comecarElo } from './elo/caderno'
import { comecarSinc } from './sync/estado'
import { comecarFoco } from './modulos/foco/relogio'
import './estilo.css'

// O Caderno confere esta marca para saber que está dentro da Mesa
document.documentElement.dataset.mesa = ''
barra()
ligarTeclado()

// Texto compartilhado de outro app chega no endereço e abre a captura já preenchida
const q = new URLSearchParams(location.search)
const veio = [...new Set([q.get('titulo'), q.get('texto'), q.get('link')].filter((s): s is string => !!s?.trim()))]
if (location.search) history.replaceState(null, '', location.pathname + location.hash)
if (veio.length) abrirCaptura(veio.join('\n'))

const raiz = createRoot(document.getElementById('raiz')!)
bd.open().then(
  () => {
    raiz.render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
    comecarTranca()
      .catch(console.error)
      .then(() => comecarSinc())
      .catch(console.error)
    comecarElo()
    comecarFoco().catch(console.error)
    registrar().catch(() => {})
    // Fora do caminho da abertura
    setTimeout(() => {
      fotoDoDia().catch(console.error)
      limparLixo().then(() => limparAnexos()).catch(console.error)
    }, 3000)
  },
  e => {
    console.error(e)
    raiz.render(
      <main className="mx-auto max-w-xl px-6 py-16">
        <h1 className="text-3xl font-bold">Não consegui abrir seus dados</h1>
        <p className="mt-3">O navegador não deixou a Mesa usar o armazenamento. Se esta é uma janela anônima, abra em uma normal. Se não, feche as outras abas da Mesa e tente de novo.</p>
        <button type="button" className="mt-5 min-h-11 rounded-xl bg-acento px-4 font-semibold text-sobre" onClick={() => location.reload()}>
          Tentar de novo
        </button>
      </main>,
    )
  },
)

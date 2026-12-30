import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'

// Escreve o sw.js com a lista de tudo que o app usa. O nome do cache muda junto com o conteúdo,
// então cada versão entra inteira: nunca metade nova, metade velha.
function semInternet(): Plugin {
  return {
    name: 'sem-internet',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, pacote) {
      const h = createHash('sha256')
      const arquivos = Object.keys(pacote).filter(n => !n.endsWith('.map')).sort()
      for (const n of arquivos) {
        const a = pacote[n]!
        h.update(n).update(a.type === 'chunk' ? a.code : a.source)
      }
      const publicos = readdirSync('public').filter(n => /\.(png|svg|webmanifest)$/.test(n)).sort()
      for (const n of publicos) h.update(n).update(readFileSync('public/' + n))
      const lista = ['./', ...arquivos.filter(n => n !== 'index.html'), ...publicos]
      const fonte = readFileSync('src/app/sw.js', 'utf8')
        .replace('__VERSAO__', h.digest('hex').slice(0, 12))
        .replace("'__LISTA__'", lista.map(n => JSON.stringify(n)).join(', '))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: fonte })
    },
  }
}

// O teclado do celular já tem emojis: as listas de emoji do editor, em 20 línguas, ficam de fora do app
const semEmojis = (): Plugin => ({
  name: 'sem-emojis',
  enforce: 'pre',
  load(id) {
    if (/@blocknote\/core\/dist\/emoji-data\.js$/.test(id.split('?')[0]!)) return 'export default null'
  },
})

export default defineConfig({
  base: './',
  plugins: [semEmojis(), react(), tailwind(), semInternet()],
  define: { __FEITO__: JSON.stringify(process.env.VERSAO ?? 'teste') },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
})

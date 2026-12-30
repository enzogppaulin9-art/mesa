/* Guarda a Mesa no aparelho na primeira visita e depois abre sempre dali, com ou sem internet.
   Uma versão nova é baixada por trás e espera: entra quando a pessoa pede ou quando o app é fechado.
   O escopo é só a pasta da Mesa; o Caderno, na pasta ao lado, cuida do dele. */
const NOME = 'mesa-b000051eb4f5'
const ARQS = ["./", "assets/Atendimentos-CXzzQc_P.js", "assets/Dinheiro-BtPKiOoz.js", "assets/Editor-BivaTCrQ.css", "assets/Editor-M2j586QW.js", "assets/Foco-CxCFm32Y.js", "assets/Grade-CnMApz92.js", "assets/Habitos-C43n1Bj-.js", "assets/Importar-CL6Xjm2U.js", "assets/Metas-BdNJK0Br.js", "assets/Musicas-BZcBvLRP.js", "assets/Painel-BUEIbj1A.js", "assets/Planilha-v8GiCGDC.js", "assets/Receber-Bl7ngG4u.js", "assets/Semana-cWBUoa-h.js", "assets/Treino-DB6E97IF.js", "assets/arrow-left-tsxY9FG0.js", "assets/clipboard-paste-D8hN-gr8.js", "assets/comments-C0RYNq8K.js", "assets/emoji-data-BvRk9kiK.js", "assets/figtree-latin-ext-wght-normal-BIPWKNyR.woff2", "assets/figtree-latin-wght-normal-BotCrtXF.woff2", "assets/file-up-BYRpBtEl.js", "assets/gabarito-extra-wght-normal-AgZ8C-lN.woff2", "assets/gabarito-latin-ext-wght-normal-lCwhROy8.woff2", "assets/gabarito-latin-wght-normal-C3GtSfLI.woff2", "assets/graficos-CzRo8O0g.js", "assets/index-B2GoNTbJ.css", "assets/index-BEIcNodJ.js", "assets/list-checks-Q5UARzLd.js", "assets/lista-Bs2Tijez.js", "assets/pencil-BkEYB7Fc.js", "assets/recado-B5hfa6fo.js", "assets/settings-2-BukudUgu.js", "assets/square-BjQtHAhF.js", "icone-192.png", "icone-512.png", "icone-mascara.png", "manifest.webmanifest"]

// O endereço que o navegador informa é sempre o de quando a página abriu, não o de agora
const chegando = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).some(c => c.url.includes('#/receber'))
async function sabeReceber() {
  for (const n of await caches.keys()) if (n.startsWith('mesa-') && n !== NOME && (await (await caches.open(n)).keys()).some(r => /\/Receber-/.test(r.url))) return true
  return false
}
self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(NOME)
      .then(c => c.addAll(ARQS.map(a => new Request(a, { cache: 'reload' }))))
      // Um link com dados aberto por uma versão antiga, que não sabe receber: esta entra na hora e a página recarrega sozinha.
      // Se a versão aberta sabe receber, recarregar faria perder o que chegou: aí esta espera a próxima abertura
      .then(async () => (await chegando()) && !(await sabeReceber()) && self.skipWaiting()),
  )
})
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(L => Promise.all(L.filter(n => n.startsWith('mesa-') && n !== NOME).map(n => caches.delete(n))))
      .then(() => self.clients.claim()),
  )
})
self.addEventListener('message', e => {
  // 'entrar' vem das versões até a fase 2, que não conferem se há dados chegando; 'ja' vem das que conferem
  if (e.data === 'ja' || (e.data === 'entrar' && !e.source?.url?.includes('#/receber'))) self.skipWaiting()
})
/* Texto ou arquivo que chega pelo "Compartilhar" do celular: fica guardado aqui e a Mesa abre para receber */
async function receber(req) {
  const f = await req.formData()
  const arq = f.getAll('arquivo').filter(a => a && typeof a === 'object' && a.size)
  const u = new URL('./', self.registration.scope)
  if (arq.length) {
    const c = await caches.open('recebido')
    await Promise.all((await c.keys()).map(k => c.delete(k)))
    await Promise.all(arq.map((a, i) => c.put(`./recebido/${i}`, new Response(a, { headers: { 'x-nome': encodeURIComponent(a.name || 'arquivo') } }))))
    u.hash = '#/importar/recebido'
  } else for (const k of ['titulo', 'texto', 'link']) if (f.get(k)) u.searchParams.set(k, f.get(k))
  return Response.redirect(u.href, 303)
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method === 'POST' && u.origin === location.origin && u.href === new URL('./receber', self.registration.scope).href) return e.respondWith(receber(e.request))
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return
  e.respondWith(
    caches
      .open(NOME)
      .then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)),
  )
})

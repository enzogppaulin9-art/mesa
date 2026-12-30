/* Guarda a Mesa no aparelho na primeira visita e depois abre sempre dali, com ou sem internet.
   Uma versão nova é baixada por trás e espera: entra quando a pessoa pede ou quando o app é fechado.
   O escopo é só a pasta da Mesa; o Caderno, na pasta ao lado, cuida do dele. */
const NOME = 'mesa-83626c0766c4'
const ARQS = ["./", "assets/Editor-BivaTCrQ.css", "assets/Editor-DkngDVPP.js", "assets/Importar-Bvwa1f9B.js", "assets/Planilha-DgvDQk0j.js", "assets/Receber-C-1NdW6U.js", "assets/comments-Cx4afNYg.js", "assets/emoji-data-BvRk9kiK.js", "assets/figtree-latin-ext-wght-normal-BIPWKNyR.woff2", "assets/figtree-latin-wght-normal-BotCrtXF.woff2", "assets/file-up-DmWDSkgo.js", "assets/gabarito-extra-wght-normal-AgZ8C-lN.woff2", "assets/gabarito-latin-ext-wght-normal-lCwhROy8.woff2", "assets/gabarito-latin-wght-normal-C3GtSfLI.woff2", "assets/index-DzPfIb5k.js", "assets/index-_dESa3QL.css", "assets/recado-D2_83Kcy.js", "icone-192.png", "icone-512.png", "icone-mascara.png", "manifest.webmanifest"]

self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(NOME)
      .then(c => c.addAll(ARQS.map(a => new Request(a, { cache: 'reload' }))))
      .then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      // Um link com dados aberto por uma versão antiga, que não sabe receber: esta entra na hora e a página recarrega sozinha
      .then(L => L.some(c => c.url.includes('#/receber')) && self.skipWaiting()),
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
  if (e.data === 'entrar') self.skipWaiting()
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

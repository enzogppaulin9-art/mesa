/* Guarda a Mesa no aparelho na primeira visita e depois abre sempre dali, com ou sem internet.
   Uma versão nova é baixada por trás e espera: entra quando a pessoa pede ou quando o app é fechado.
   O escopo é só a pasta da Mesa; o Caderno, na pasta ao lado, cuida do dele. */
const NOME = 'mesa-__VERSAO__'
const ARQS = ['__LISTA__']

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

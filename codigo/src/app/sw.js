/* Guarda a Mesa no aparelho na primeira visita e depois abre sempre dali, com ou sem internet.
   Uma versão nova é baixada por trás e espera: entra quando a pessoa pede ou quando o app é fechado.
   O escopo é só a pasta da Mesa; o Caderno, na pasta ao lado, cuida do dele. */
const NOME = 'mesa-__VERSAO__'
const ARQS = ['__LISTA__']

self.addEventListener('install', e => {
  e.waitUntil(caches.open(NOME).then(c => c.addAll(ARQS.map(a => new Request(a, { cache: 'reload' })))))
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
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return
  e.respondWith(
    caches
      .open(NOME)
      .then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)),
  )
})

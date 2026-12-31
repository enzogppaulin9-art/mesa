/* Guarda a Mesa no aparelho na primeira visita e depois abre sempre dali, com ou sem internet.
   Uma versão nova é baixada por trás e espera: entra quando a pessoa pede ou quando o app é fechado.
   O escopo é só a pasta da Mesa; o Caderno, na pasta ao lado, cuida do dele. */
const NOME = 'mesa-23694e463c1b'
const ARQS = ["./", "assets/Atendimentos-UeEy_8oF.js", "assets/Dinheiro-D05hgaV9.js", "assets/DoModulo-BzBLFsH6.js", "assets/Editor-BivaTCrQ.css", "assets/Editor-CJhC4Y16.js", "assets/Foco-frP3e1vA.js", "assets/Grade-9icjTttw.js", "assets/Habitos-Z9wXOVnv.js", "assets/Importar-C2z91ER9.js", "assets/Lancar-riyzgmN_.js", "assets/Metas-BfMzfsg6.js", "assets/Musicas-Brz9NFvn.js", "assets/Painel-CBlrfxxO.js", "assets/Planilha-BKN6NKc1.js", "assets/Psicologa-VigE3Neb.js", "assets/Quadro-B6fKNabB.js", "assets/Receber-D8hBtvIG.js", "assets/Semana-DGjr4xKr.js", "assets/Treino-Bhs33iHZ.js", "assets/arrow-left-BLa3b5n0.js", "assets/calendar-plus-DwaFh0ir.js", "assets/clipboard-paste-8Z6nsRrW.js", "assets/comments-UPMvSOop.js", "assets/emoji-data-BvRk9kiK.js", "assets/figtree-latin-ext-wght-normal-BIPWKNyR.woff2", "assets/figtree-latin-wght-normal-BotCrtXF.woff2", "assets/file-up-DW5gj1iK.js", "assets/gabarito-extra-wght-normal-AgZ8C-lN.woff2", "assets/gabarito-latin-ext-wght-normal-lCwhROy8.woff2", "assets/gabarito-latin-wght-normal-C3GtSfLI.woff2", "assets/graficos-Cc12Y35k.js", "assets/grupos-ehQiLaHp.js", "assets/index-CLmShjEU.js", "assets/index-iQ0x_grn.css", "assets/list-checks-DCpa4vl8.js", "assets/lista-CHhgi1bA.js", "assets/manha-deitada-CYz9DpjF.webp", "assets/manha-pe-C9Xzr71K.webp", "assets/message-circle-LUzDryo7.js", "assets/pencil-DRv2QLr3.js", "assets/settings-2-DypiS7vm.js", "assets/square-BasQjBE7.js", "assets/tarde-deitada-BsQyv1n7.webp", "assets/tarde-pe-H8s3zen6.webp", "assets/usar-Bw9zKkLD.js", "icone-192.png", "icone-512.png", "icone-mascara.png", "manifest.webmanifest"]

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

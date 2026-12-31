// Serve a Mesa montada (dist) em /mesa/ e o pacote do Caderno em /caderno/, no mesmo endereço, como no GitHub Pages
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path')
const DIST = process.env.DIST || path.join(__dirname, '../../dist'), CAD = process.env.CADERNO || path.join(__dirname, '../../../../caderno')
const T = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
let ruins = 0
exports.ok = (c, t, x) => { ruins += !c; console.log((c ? 'ok    ' : 'FALHA ') + t + (c ? '' : ' ' + JSON.stringify(x))) }
exports.abrir = async (o = {}) => {
  const pastas = { mesa: DIST, caderno: o.semCaderno ? null : CAD }
  const w = http.createServer((q, a) => {
    const [, p, r] = /^\/(mesa|caderno)\/([^?]*)/.exec(q.url) || [], f = p && pastas[p] && path.join(pastas[p], r || 'index.html')
    if (!f || !fs.existsSync(f)) { a.statusCode = 404; return a.end('nada') }
    a.writeHead(200, { 'content-type': T[path.extname(f)] || 'text/plain' }); a.end(fs.readFileSync(f))
  })
  await new Promise(k => w.listen(0, k))
  const O = 'http://localhost:' + w.address().port, b = await chromium.launch(o.fora ? { proxy: { server: o.fora, bypass: 'localhost' } } : {}), erros = []
  const cel = { viewport: { width: 384, height: 800 }, isMobile: true, hasTouch: true }
  const x = await b.newContext({ locale: 'pt-BR', timezoneId: process.env.FUSO || 'America/Sao_Paulo', acceptDownloads: true, ...(o.pc ? { viewport: { width: 1280, height: 860 } } : cel), ...o.contexto })
  const vigia = p => { p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (m.type() !== 'error' || /Failed to load resource|ERR_/.test(m.text())) return; const i = erros.push(m.text()) - 1; m.args()[0]?.evaluate(e => e?.issues && JSON.stringify(e.issues)).then(x => x && (erros[i] = x), () => {}) }) }
  const nova = async (u = '/mesa/', antes) => { const p = await x.newPage(); p.setDefaultTimeout(8000); vigia(p); if (antes) await antes(p); await p.goto(O + u); return p }
  // Outro aparelho: navegador com armazenamento separado, no mesmo endereço
  const aparelho = async (c = {}) => {
    const y = await b.newContext({ locale: 'pt-BR', timezoneId: process.env.FUSO || 'America/Sao_Paulo', acceptDownloads: true, serviceWorkers: 'block', ...(c.pc ? { viewport: { width: 1280, height: 860 } } : cel), ...c.contexto })
    return { x: y, nova: async (u = '/mesa/', antes) => { const p = await y.newPage(); p.setDefaultTimeout(8000); vigia(p); if (antes) await antes(p); await p.goto(O + u); return p } }
  }
  return {
    O, b, x, erros, pastas, nova, aparelho,
    // O Caderno que está dentro da Mesa
    dentro: async p => { await p.waitForSelector('iframe', { state: 'attached', timeout: 9000 }); const f = await (await p.$('iframe')).contentFrame(); await f.waitForFunction(() => typeof Loja !== 'undefined' && !document.body.classList.contains('abrindo'), null, { timeout: 12000 }); return f },
    semRede: async () => { w.closeAllConnections(); await new Promise(k => w.close(k)); await x.setOffline(true) },
    fim: async () => { exports.ok(!erros.length, 'nenhum erro de página', erros.slice(0, 5)); await b.close(); process.exit(ruins ? 1 : 0) },
  }
}
exports.semear = f => f.evaluate(async () => {
  const D = 864e5, t = Date.now(), dia = n => { const d = new Date(t + n * D); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
  Loja.por('materias', { id: 'fis', nome: 'Fisiologia', cor: 1, detalhe: '', criado: 1 }); Loja.por('materias', { id: 'his', nome: 'Histologia', cor: 3, detalhe: '', criado: 2 })
  Loja.por('notas', { id: 'n1', titulo: 'Potencial de ação', corpo: 'A despolarização abre canais de **sódio** no axônio.', mat: 'fis', criado: 1, mod: 1 })
  Loja.por('notas', { id: 'n2', titulo: 'Epitélio de transição', corpo: 'Reveste a bexiga urinária.', mat: 'his', criado: 2, mod: 2 })
  const srs = due => ({ f: { st: 2, s: 5, d: 5, due, last: t - 9 * D, reps: 3, laps: 0, step: 0 } })
  for (let i = 0; i < 7; i++) Loja.por('cartoes', { id: 'c' + i, mat: i < 5 ? 'fis' : 'his', nota: 'n1', tipo: 'qa', q: 'Pergunta ' + i, a: 'R', extra: '', criado: 1, srs: srs(t - D) })
  for (let i = 0; i < 4; i++) Loja.por('cartoes', { id: 'a' + i, mat: 'his', nota: 'n2', tipo: 'qa', q: 'Amanhã ' + i, a: 'R', extra: '', criado: 1, srs: srs(t + D) })
  Loja.por('agenda', { id: 'p1', titulo: 'Prova 1', tipo: 'prova', mat: 'his', data: dia(5), feito: false })
  Loja.por('conf', { id: 'agenda', cals: [{ id: 'x', nome: 'x' }], desde: dia(-1), tudo: false, regras: [] })
  const h = new Date(t); h.setHours(14, 0, 0, 0)
  Loja.por('conf', { id: 'online', url: '', em: t, de: t - 3 * D, ate: t + 30 * D, E: [{ id: 'e1', titulo: 'Histologia', ini: +h, fim: +h + 72e5, dia: false, onde: 'Sala 3' }, { id: 'e2', titulo: 'Aula de Fisiologia', ini: +h + D, fim: +h + D + 72e5, dia: false, onde: '' }] })
  while (Loja.pendente) await new Promise(r => setTimeout(r, 30))
})

// Tela cheia com o teclado por cima, como no Android: o campo, os diálogos e a barra do editor ficam à vista
const { ok, abrir } = require('./base.cjs'), F = __dirname + '/../../.fotos/'
;(async () => {
  const semAviso = process.argv[2] === 'reserva', t = await abrir({ semCaderno: true })
  await t.x.addInitScript(sem => {
    const mm = window.matchMedia.bind(window); window.matchMedia = q => (/display-mode: fullscreen/.test(q) ? { matches: true, addEventListener() {}, removeEventListener() {} } : mm(q))
    const v = new EventTarget(); v.overlaysContent = false; v.boundingRect = new DOMRect(0, 0, 0, 0); Object.defineProperty(navigator, 'virtualKeyboard', { value: sem ? undefined : v, configurable: true })
    window.teclado = h => { v.boundingRect = new DOMRect(0, innerHeight - h, innerWidth, h); v.dispatchEvent(new Event('geometrychange')) }; if (sem) localStorage.setItem('mesa-teclado', '1')
  }, semAviso)
  const p = await t.nova('/mesa/#/capturar'), A = 340, sobe = h => semAviso ? p.waitForTimeout(450) : p.evaluate(h => window.teclado(h), h).then(() => p.waitForTimeout(150)), limite = () => p.evaluate(() => innerHeight - parseInt(getComputedStyle(document.documentElement).getPropertyValue('--teclado')))
  await p.click('dialog textarea'); await sobe(A); const l = await limite(); ok(semAviso ? l < 500 : l === 800 - A, 'a altura do teclado é conhecida', l); const d = await p.locator('dialog').boundingBox(); ok(d.y >= 0 && d.y + d.height <= l + 1, 'a captura fica inteira acima do teclado', [d, l]); await p.screenshot({ path: F + 'c-captura.png' })
  await p.keyboard.press('Escape'); await sobe(0); await p.evaluate(() => { location.hash = '#/paginas' }); await p.click('main >> button:has-text("Nova")'); await p.click('dialog >> button:has-text("Texto, listas")'); await p.waitForSelector('.bn-editor'); await p.tap('.bn-editor'); await sobe(A)
  for (let i = 0; i < 22; i++) { await p.keyboard.type('Linha ' + i); await p.keyboard.press('Enter') } await p.keyboard.type('Fim'); await p.waitForTimeout(250)
  const y = await p.evaluate(() => { const r = [...document.querySelectorAll('.bn-block-content')].findLast(e => /Fim/.test(e.innerText)).getBoundingClientRect(); return [r.top, r.bottom] }), b = await p.locator('[role=toolbar][aria-label=Escrita]').boundingBox(), l2 = await limite(); ok(y[0] > 0 && y[1] <= b.y + 1, 'a linha que se escreve fica acima da barra', [y, b.y]); ok(Math.abs(b.y + b.height - l2) < 2, 'a barra do editor encosta no teclado', [b, l2]); ok(!(await p.locator('nav[aria-label=Principal]').last().isVisible()), 'as abas saem enquanto se escreve'); await p.screenshot({ path: F + 'c-editor.png' })
  await p.click('[aria-label="Blocos"]'); await p.waitForSelector('.bn-suggestion-menu'); await p.waitForTimeout(200); const m = await p.locator('.bn-suggestion-menu').boundingBox(); ok(m.y >= 0 && m.y + m.height <= l2 + 1, 'o menu de blocos cabe acima do teclado', [m, l2]); await p.screenshot({ path: F + 'c-blocos.png' })
  await p.keyboard.press('Escape'); await p.evaluate(() => document.activeElement.blur()); await sobe(0); await p.waitForTimeout(350); ok(await limite() === 800, 'fechou o teclado, a tela volta', await limite()); await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 700)); process.exit(1) })

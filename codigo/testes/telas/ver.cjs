// Fotos e medidas em celular pequeno, tablet e computador, claro e escuro
const { ok, abrir, semear } = require('./base.cjs'), F = __dirname + '/../../.fotos/'
;(async () => {
  for (const [n, w, h, tema] of [['cel', 384, 800, 'light'], ['mini', 330, 640, 'dark'], ['tab', 800, 1200, 'dark'], ['pc', 1366, 820, 'light']]) {
    const t = await abrir({ contexto: { viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900, colorScheme: tema } })
    const p = await t.nova(), f = await t.dentro(p); await semear(f); await p.waitForSelector('text=para revisar')
    for (const s of ['entregar relatório de histologia hoje 16h', 'comprar pão hoje', 'uma tarefa de nome bem comprido para ver como a linha quebra quando não cabe em uma linha só no celular pequeno hoje', 'pagar boleto 28/12/2026', 'regar as plantas toda segunda e quinta', 'dentista em 3 dias às 8h30', 'almoço 32,50 pix', 'ideia: riff em mi menor', 'nota: https://exemplo.com/um-endereco-muito-comprido-sem-nenhum-espaco-para-quebrar-a-linha-aqui']) { await p.evaluate(() => { location.hash = '#/capturar' }); await p.fill('dialog textarea', s); await p.click('dialog >> button:text-is("Guardar")'); await p.waitForSelector('dialog', { state: 'detached' }) }
    const sobra = () => p.evaluate(() => { const r = [...document.querySelectorAll('main *, nav *, dialog[open] *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > innerWidth + 1 && !e.closest('.sr-only') && getComputedStyle(e).position !== 'absolute' }); return [document.documentElement.scrollWidth - innerWidth, r.slice(0, 3).map(e => e.outerHTML.slice(0, 90))] })
    // Alvos de toque com menos de 36 px de altura. Dentro da agenda os blocos são baixos de propósito, como no Google Agenda
    const miudo = () => p.evaluate(() => [...document.querySelectorAll('main button, main a, nav button, nav a, dialog[open] button')].filter(e => { const b = e.getBoundingClientRect(); return b.height && b.height < 36 && !e.closest('.agenda :is(.ag-letra, [role=checkbox])') }).map(e => e.outerHTML.slice(0, 80)))
    const R = []
    for (const tela of ['hoje', 'tarefas', 'entrada', 'ajustes', 'lixeira']) { await p.evaluate(t => { location.hash = '#/' + t }, tela); await p.waitForTimeout(350); const [s, L] = await sobra(), m = await miudo(); if (s > 0 || L.length || m.length) R.push([tela, s, L, m]); await p.screenshot({ path: `${F}${n}-${tela}.png`, fullPage: tela !== 'hoje' || w > 700 }) }
    await p.evaluate(() => { location.hash = '#/capturar' }); await p.fill('dialog textarea', 'estudar histologia toda quarta 19h'); await p.click('text=Ajustar dia e hora'); await p.waitForTimeout(250); { const [s, L] = await sobra(); if (s > 0 || L.length) R.push(['captura', s, L]) } await p.screenshot({ path: `${F}${n}-captura.png` }); await p.keyboard.press('Escape'); await p.waitForSelector('dialog', { state: 'detached' })
    await p.keyboard.press('Control+k'); await p.fill('[role=combobox]', 'histo'); await p.waitForTimeout(350); await p.screenshot({ path: `${F}${n}-busca.png` }); await p.keyboard.press('Escape')
    await p.evaluate(() => { location.hash = '#/faculdade/hoje' }); await p.waitForTimeout(500); await p.screenshot({ path: `${F}${n}-faculdade.png` })
    ok(!R.length, `${n}: nada sobra para o lado e nenhum botão miúdo`, R); ok(!t.erros.length, `${n}: sem erros`, t.erros.slice(0, 3)); await t.b.close()
  }
  process.exit(0)
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

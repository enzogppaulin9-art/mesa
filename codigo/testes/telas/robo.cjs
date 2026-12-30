// Com "paginas" depois do número, fica nas planilhas e páginas. Toques ao acaso: nada pode quebrar, nem sobrar janela presa
const { ok, abrir, semear } = require('./base.cjs')
;(async () => {
  let s = +(process.argv[2] || 7); const ac = n => (s = (s * 48271) % 2147483647) % n
  const t = await abrir({ pc: s % 2 === 0 }), p = await t.nova(), f0 = await t.dentro(p); await semear(f0); await p.waitForSelector('text=para revisar'); p.on('download', () => {}); p.on('dialog', d => d.dismiss())
  const L = ['comprar pão amanhã', '32,50', 'x', 'toda segunda 25h', 'dia 31/02 ligar', '🙂🙂', '<b>oi</b> sexta', 'recebi 1.234,56 pix', '   ', 'a'.repeat(700), '((*[', '99999999999999 reais', '00/00/0000'], fim = Date.now() + 45000, P = process.argv[3] === 'paginas'; let U = []
  if (P) { const a = require('path').join(require('os').tmpdir(), `robo-${process.argv[2]}.csv`); require('fs').writeFileSync(a, 'Data;Item;Tipo;Valor;Saldo;Status;Feito\n' + Array.from({ length: 40 }, (_, i) => `${String(1 + i % 28).padStart(2, '0')}/12/2026;Coisa ${i};${'ABC'[i % 3]};${i},50;${(i * (i + 1) / 2 + (i + 1) / 2).toFixed(2).replace('.', ',')};${['Feito', 'Falhou', ''][i % 3]};${i % 2 ? 'sim' : 'não'}`).join('\n')); await p.evaluate(() => { location.hash = '#/importar' }); await p.setInputFiles('main input[type=file]', a); await p.click('button:has-text("Importar 40")'); await p.waitForSelector('[role=grid]'); U.push(await p.evaluate(() => location.hash)); await p.evaluate(() => { location.hash = '#/paginas' }); await p.click('main >> button:has-text("Nova")'); await p.locator('dialog h3 + ul button').first().click(); await p.waitForSelector('.bn-editor'); U.push(await p.evaluate(() => location.hash)) }
  let n = 0, bons = 0, forte = null
  while (Date.now() < fim) {
    n++; const k = ac(100); if (P && !(n % 25)) await p.evaluate(u => { location.hash = u }, U[ac(2)])
    try {
      if (k < 8) await p.keyboard.press(['Escape', 'Enter', 'Control+k', 'n', '1', '2', '3', 'ArrowDown', 'Tab', '4', 'Delete', 'F2', 'Control+z', 'Shift+ArrowDown', 'Backspace'][ac(P ? 15 : 10)])
      else if (k < 12) await p.goBack({ timeout: 400, waitUntil: 'commit' })
      else if (k < 30) { const c = p.locator('input:visible:not([type=file]):not([type=radio]):not([type=checkbox]), textarea:visible'), q = await c.count(); if (q) { const e = c.nth(ac(q)), ty = await e.getAttribute('type'); await e.fill(ty === 'date' ? ['2027-02-28', '', '1999-01-01'][ac(3)] : ty === 'time' ? ['00:00', '', '23:59'][ac(3)] : L[ac(L.length)], { timeout: 300 }) } }
      else if (k < 34) { const c = p.locator('select:visible'), q = await c.count(); if (q) await c.nth(ac(q)).selectOption({ index: ac(3) }, { timeout: 300 }) }
      else { const R = (await p.locator('dialog[open]').count()) ? 'dialog[open]' : (await p.evaluate(() => location.hash.startsWith('#/faculdade'))) ? null : 'body'; if (!R) { await p.evaluate(() => { location.hash = '#/hoje' }); continue } const c = p.locator(R).locator('button:visible, a:visible, label:visible, summary:visible, [role=option]:visible, [role=gridcell]:visible, .bn-block-content:visible, summary:visible'), q = await c.count(); if (q) { const e = c.nth(ac(q)); if (/arquivo/.test(await e.innerText({ timeout: 200 }).catch(() => ''))) continue; await e.click({ timeout: 300 }); bons++ } }
    } catch (e) { if (/crash|closed/.test(e.message)) { forte = e.message; break } }
    if (!p.url().includes('/mesa/')) { if (p.url() !== 'about:blank') { forte = p.url(); break } await p.goto(t.O + '/mesa/'); await p.waitForSelector('main') }
    if (!(n % 40)) { const v = await p.evaluate(() => [document.querySelector('#raiz').childElementCount, document.querySelectorAll('dialog').length, document.querySelectorAll('iframe').length, document.documentElement.scrollWidth - innerWidth]); if (!v[0] || v[1] > 1 || v[2] > 1 || v[3] > 0) { forte = v; await p.screenshot({ path: __dirname + '/../../.fotos/robo.png' }); break } }
  }
  ok(bons > 60, 'o robô acertou toques', bons)
  ok(!forte, `${n} ações, ${bons} toques certeiros, sem travar`, forte)
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.evaluate(() => { location.hash = '#/tarefas' }); await p.waitForSelector('h1:has-text("Tarefas")', { timeout: 5000 }).then(() => ok(true, 'continua respondendo'), () => ok(false, 'continua respondendo'))
  const x = await p.evaluate(async () => { const r = indexedDB.open('mesa'); await new Promise(k => (r.onsuccess = k)); const T = await new Promise(k => { const q = r.result.transaction('tarefas').objectStore('tarefas').getAll(); q.onsuccess = () => k(q.result) }); window.nT = T.length; return T.filter(t => !t.titulo || (t.vence && !/^\d{4}-\d\d-\d\d$/.test(t.vence)) || (t.hora && !/^\d\d:\d\d$/.test(t.hora)) || (t.repete && !t.vence)) }); ok(!x.length, 'nenhuma tarefa guardada com defeito', x.slice(0, 3))
  console.log('tarefas no fim:', await p.evaluate(() => window.nT))
  await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

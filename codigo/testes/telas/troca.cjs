// Versão nova entrando na pior hora: nada do que está chegando pode sumir. MESA_ANTIGA: a versão que está no ar
const { ok, abrir } = require('./base.cjs'), fs = require('fs'), os = require('os'), path = require('path'), { deflateSync, strToU8 } = require('fflate')
const d = { app: 'mesa', versao: 2, feito: 1, dados: { tarefas: [{ id: 't1', titulo: 'Chegou pelo link', estado: 'aberta', ordem: 1, criado: 1, mod: 1 }] } }, texto = 'MESA1.' + Buffer.from(deflateSync(strToU8(JSON.stringify(d)))).toString('base64url')
;(async () => {
  const t = await abrir({ semCaderno: true }), nova = t.pastas.mesa
  // A "próxima" versão: a mesma montagem com outro nome no serviço
  const prox = fs.mkdtempSync(path.join(os.tmpdir(), 'mesa-prox-')); fs.cpSync(nova, prox, { recursive: true }); fs.writeFileSync(prox + '/sw.js', fs.readFileSync(prox + '/sw.js', 'utf8').replace(/'mesa-[^']+'/, "'mesa-proxima'"))
  const volta = p => p.evaluate(() => { let h = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); document.dispatchEvent(new Event('visibilitychange')); h = false; document.dispatchEvent(new Event('visibilitychange')) })
  const espera = p => p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); const n = r.installing; if (n) await new Promise(k => n.addEventListener('statechange', () => n.state !== 'installing' && k())); return !!r.waiting })
  const nome = p => p.evaluate(async () => (await caches.keys()).filter(n => n.startsWith('mesa-')).join())
  for (const [de, para, diz] of [[process.env.MESA_ANTIGA, nova, 'da versão no ar para esta'], [nova, prox, 'desta para a próxima']]) {
    if (!de) { console.log('sem MESA_ANTIGA: pulei ' + diz); continue }
    t.pastas.mesa = de; const v = await t.nova('/mesa/#/tarefas'); await v.waitForSelector('main'); await v.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await v.waitForTimeout(500); await v.reload(); await v.waitForSelector('main')
    // A nova baixa com a tela Importar aberta; escolher um arquivo esconde o app e volta
    await v.evaluate(() => { location.hash = '#/importar'; window.marca = 1 }); t.pastas.mesa = para; ok(await espera(v), diz + ': a nova baixou e espera'); await v.waitForTimeout(300); if (de === nova) await volta(v); await v.waitForTimeout(900); if (de === nova) ok(await v.evaluate(() => window.marca) === 1, diz + ': voltar da escolha de um arquivo não recarrega'); await v.close()
    // Link com dados aberto com a nova esperando
    const p = await t.nova('/mesa/#/receber/' + texto); await p.waitForSelector('text=Chegou para a Mesa'); await p.waitForTimeout(1500); await volta(p); await p.waitForTimeout(900); ok(await p.locator('text=Guardar na Mesa').count() === 1, diz + ': os dados do link continuam na tela')
    if (de === nova) { await p.reload(); await p.waitForSelector('text=Guardar na Mesa'); ok(true, 'e voltam se a página recarregar') }
    await p.click('text=Guardar na Mesa'); await p.waitForTimeout(400); if (de === nova) { await p.reload(); await p.waitForSelector('text=Nada chegou'); ok(true, 'depois de guardar, não voltam') } await p.close()
    // Na próxima abertura a nova entra sozinha, com os dados
    const q = await t.nova('/mesa/#/tarefas'); await q.waitForSelector('text=Chegou pelo link'); await q.waitForTimeout(1500); const n = await nome(q); ok(!n.includes(','), diz + ': a nova entra sozinha na abertura seguinte', n); ok(await q.locator('text=Chegou pelo link').count() === 1, diz + ': com os dados'); await q.close()
  }
  fs.rmSync(prox, { recursive: true }); await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 700)); process.exit(1) })

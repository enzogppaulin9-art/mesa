// Backup, restauração, troca de versão e duas janelas
const { ok, abrir, semear } = require('./base.cjs'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process')
;(async () => {
  const t = await abrir({ pc: true }), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mesa-'))
  const p = await t.nova(), f = await t.dentro(p); await semear(f); await p.waitForSelector('text=7 cartões para revisar')
  await p.keyboard.press('n'); await p.fill('dialog textarea', 'comprar pão amanhã'); await p.keyboard.press('Enter'); await p.waitForSelector('text=Tarefa guardada para amanhã.'); ok(true, 'tecla N captura')
  await p.waitForSelector('dialog', { state: 'detached' }); await p.keyboard.press('2'); await p.waitForSelector('h1:has-text("Painel")'); ok(true, 'tecla 2 vai para o Painel')
  // Duas janelas: uma vê o que a outra faz
  const q = await t.nova('/mesa/#/tarefas'); await q.waitForSelector('text=Comprar pão'); await p.keyboard.press('n'); await p.fill('dialog textarea', 'segunda janela hoje'); await p.click('dialog label:has-text("Tarefa")'); await p.click('dialog >> text=Guardar'); await q.waitForSelector('main >> text=Segunda janela'); ok(true, 'a outra janela se atualiza sozinha'); await q.close()
  await p.click('nav:visible >> text=Ajustes'); await p.waitForSelector('text=Você ainda não salvou nenhum')
  let [d] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Salvar backup")')]); const z = path.join(dir, d.suggestedFilename()); await d.saveAs(z); await p.waitForSelector('text=com o Caderno junto')
  ok(/^mesa-\d{4}-\d\d-\d\d\.zip$/.test(d.suggestedFilename()), 'nome do backup', d.suggestedFilename())
  cp.execFileSync('unzip', ['-q', z, '-d', dir + '/a']); cp.execFileSync('unzip', ['-q', dir + '/a/caderno.zip', '-d', dir + '/c']); const L = fs.readdirSync(dir + '/a').sort().join()
  ok(L === 'caderno.zip,despesas.csv,entrada.md,mesa.json,tarefas.csv' && fs.existsSync(dir + '/c/Fisiologia/Potencial de ação.md'), 'o .zip abre fora do app, com o Caderno dentro', L); ok(/Comprar pão;\d\d\/\d\d\/\d{4};;aberta/.test(fs.readFileSync(dir + '/a/tarefas.csv', 'utf8')), 'tarefas em planilha')
  // Mudou, excluiu, e volta ao backup
  await p.keyboard.press('1'); await p.click('section[aria-label=Tarefas] >> text=Comprar pão'); await p.click('dialog >> text=Excluir'); await p.click('nav:visible >> text=Lixeira'); await p.click('text=Esvaziar'); await p.click('text=Apagar de vez'); await p.waitForSelector('text=Vazia.')
  await p.click('nav:visible >> text=Ajustes'); await p.setInputFiles('input[type=file]', z); await p.waitForSelector('dialog >> text=Na cópia'); const dl = await p.innerText('dialog'); ok(/Tarefas\s+2\s+1/.test(dl), 'prévia antes de restaurar', dl); await p.click('dialog >> button:text-is("Restaurar")'); await p.waitForSelector('text=1 item mudou'); ok(true, 'restaurar traz de volta o que foi apagado')
  await p.click('[role=status] >> text=Desfazer'); await p.waitForTimeout(400); await p.keyboard.press('1'); await p.waitForSelector('nav [aria-current=page]:has-text("Hoje")'); await p.waitForTimeout(300); ok(!/Comprar pão/.test(await p.innerText('main')), 'desfazer a restauração')
  await p.click('nav:visible >> text=Ajustes'); await p.setInputFiles('input[type=file]', { name: 'foto.zip', mimeType: 'application/zip', buffer: Buffer.from('nada disso') }); await p.waitForSelector('text=Não consegui ler este arquivo'); ok(true, 'arquivo errado é recusado com explicação')
  await p.click('text=Voltar a um dia anterior'); ok(await p.locator('li:has-text("antes de restaurar")').count() >= 1, 'cópias guardadas no aparelho aparecem')
  // Versão nova: baixa por trás, espera a pessoa e entra sem perder nada
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await p.reload(); await p.waitForSelector('text=Procurar atualização'); await p.click('text=Procurar atualização'); await p.waitForSelector('text=Você já está na versão mais nova.'); ok(true, 'procurar atualização, sem novidade')
  fs.cpSync(t.pastas.mesa, dir + '/v2', { recursive: true }); const js = fs.readdirSync(dir + '/v2/assets').find(n => /^index-.*\.js$/.test(n)); fs.writeFileSync(dir + '/v2/assets/' + js, fs.readFileSync(dir + '/v2/assets/' + js, 'utf8').replace('Versão de ', 'Edição de ')); fs.writeFileSync(dir + '/v2/sw.js', fs.readFileSync(dir + '/v2/sw.js', 'utf8').replace(/mesa-[0-9a-f]{12}/, 'mesa-222222222222')); t.pastas.mesa = dir + '/v2'
  await p.click('text=Procurar atualização'); await p.waitForSelector('text=Edição de', { timeout: 9000 }); ok(true, 'versão nova entra na hora quando pedida'); await p.keyboard.press('1'); await p.waitForSelector('main >> text=Segunda janela'); ok(true, 'com os dados no lugar'); ok((await p.evaluate(() => caches.keys())).filter(k => k.startsWith('mesa-')).length === 1 && (await p.evaluate(() => caches.keys())).some(k => k.startsWith('caderno-')), 'só a versão nova fica guardada, e a do Caderno não é tocada')
  await t.semRede(); await p.reload(); await p.waitForSelector('main >> text=Segunda janela'); ok(true, 'e abre sem internet')
  fs.rmSync(dir, { recursive: true }); await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

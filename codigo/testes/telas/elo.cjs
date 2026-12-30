// O Caderno de verdade dentro da Mesa, com e sem internet
const { ok, abrir, semear } = require('./base.cjs')
;(async () => {
  const t = await abrir()
  const m = await t.nova()
  await m.waitForSelector('text=Comece guardando')
  let f = await t.dentro(m)
  ok(true, 'o Caderno carrega por trás, sem a pessoa abrir')
  await semear(f)
  await m.waitForSelector('text=7 cartões para revisar', { timeout: 6000 })
  ok(true, 'revisões do Caderno aparecem no Hoje sozinhas')
  const h = await m.innerText('main')
  ok(/Prova 1, Histologia, em 5 dias/.test(h) && /Fisiologia 5, Histologia 2/.test(h), 'prova e conta por matéria', h)
  ok(/14h\s*Histologia/.test(h) && /Sala 3/.test(h), 'aula de hoje na agenda', h)
  ok(/Aula de Fisiologia/.test(h), 'aula de amanhã em Próximos dias', h)
  await m.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active)
  await f.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active)
  await m.waitForTimeout(400)

  // Escrevendo na Mesa enquanto o Caderno termina de carregar: as letras não podem se perder
  const e = await t.nova('/mesa/#/capturar'); await e.waitForSelector('dialog textarea'); const frase = 'estudar bastante antes da prova de sexta '.repeat(3); await e.keyboard.type(frase, { delay: 28 }); await t.dentro(e); await e.keyboard.type('fim')
  ok(await e.inputValue('dialog textarea') === frase + 'fim', 'o Caderno não rouba o teclado ao carregar por trás', await e.inputValue('dialog textarea')); await e.close()

  await t.semRede(); await m.close()
  const p = await t.nova()
  await p.waitForSelector('text=7 cartões para revisar')
  ok(true, 'sem internet: a Mesa abre com as revisões')
  await p.click('button:text-is("Revisar")')
  f = await t.dentro(p)
  await f.waitForFunction(() => document.body.dataset.tela === 'estudo', null, { timeout: 6000 })
  ok(await p.evaluate(() => location.hash) === '#/faculdade', 'sem internet: Revisar abre o estudo dentro da Mesa')
  await f.waitForSelector('text=/Pergunta \\d/'); await p.screenshot({ path: __dirname + '/../../.fotos/estudo.png' })
  await f.evaluate(() => ir('hoje')); await f.waitForFunction(() => document.body.dataset.tela === 'hoje')
  ok(await f.isVisible('#topo .volta-mesa') && !(await f.isVisible('#lateral .volta-mesa')) && !(await f.isVisible('.instale')), 'botão Mesa no alto do Caderno, sem o convite de instalar')
  ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#topo > *')].every(e => e.getBoundingClientRect().right <= innerWidth)), 'a barra do Caderno cabe no celular')
  await p.screenshot({ path: __dirname + '/../../.fotos/dentro.png' })
  await f.click('#topo .volta-mesa'); await p.waitForSelector('text=para revisar')
  ok(await p.evaluate(() => location.hash) === '#/hoje', 'o botão Mesa volta')
  // Resposta dada dentro do Caderno muda a conta na Mesa
  await f.evaluate(() => { const c = Loja.get('cartoes', 'c0'); Loja.por('cartoes', { ...c, srs: { f: { ...c.srs.f, due: Date.now() + 9 * 864e5, last: Date.now() } } }) })
  await p.waitForSelector('text=6 cartões para revisar', { timeout: 5000 }); ok(true, 'cartão respondido muda a conta na Mesa')
  // Busca nas notas do Caderno
  await p.click('[aria-label=Buscar]:visible'); await p.fill('[role=combobox]', 'sodio'); await p.waitForSelector('[role=option]:has-text("Potencial de ação")')
  ok(/despolarização abre canais de sódio/.test(await p.innerText('[role=option]:has-text("Potencial de ação")')), 'a busca acha palavra no meio da nota do Caderno, sem acento')
  await p.click('[role=option]:has-text("Potencial de ação")'); await f.waitForFunction(() => document.body.dataset.tela === 'nota'); ok(true, 'e abre a nota')
  await f.click('#topo .volta-mesa')
  // Voltar do aparelho
  await p.waitForSelector('text=para revisar'); await p.click('nav:visible >> text=Tarefas'); await p.waitForSelector('h1:has-text("Tarefas")'); await p.goBack(); await p.waitForSelector('text=para revisar'); ok(true, 'voltar do aparelho anda entre as telas')
  // Do Caderno para a Mesa e voltar pelo botão do aparelho: sempre muda algo na tela
  await p.click('button:text-is("Abrir o Caderno")'); await f.evaluate(() => ir('notas')); await f.waitForFunction(() => document.body.dataset.tela === 'notas'); await f.click('#topo .volta-mesa'); await p.waitForSelector('text=para revisar'); await p.goBack(); await p.waitForTimeout(300); ok(await p.evaluate(() => location.hash === '#/faculdade') && await f.evaluate(() => document.body.dataset.tela) === 'notas', 'voltar do aparelho reabre o Caderno onde estava'); await f.click('#topo .volta-mesa'); await p.waitForSelector('text=para revisar')
  // Tema passa para dentro
  await p.evaluate(() => { location.hash = '#/ajustes' }); await p.click('label:has-text("Escuro")')
  ok(await f.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'o tema escuro vale também no Caderno'); await p.click('label:has-text("Automático")'); ok(await f.evaluate(() => document.documentElement.dataset.theme === undefined), 'e volta')
  // Amanhã, sem o Caderno ter aberto
  await p.close(); const am = await t.nova('/mesa/', p => p.clock.install({ time: Date.now() + 864e5 }))
  await am.waitForSelector('text=para revisar'); const n = +/(\d+) cartões/.exec(await am.innerText('main'))[1]; ok(n === 10, 'no dia seguinte a conta já vem certa, antes de o Caderno carregar', n)
  // O Caderno sozinho continua igual
  const c = await t.nova('/caderno/'); await c.waitForFunction(() => typeof Loja !== 'undefined' && !document.body.classList.contains('abrindo'))
  ok(await c.evaluate(() => !Elo.dentro && !document.querySelector('.volta-mesa') && Loja.D.notas.size === 2), 'o Caderno sozinho segue como antes, com as mesmas notas')
  await c.evaluate(() => Loja.por('notas', { id: 'n3', titulo: 'Nota nova', corpo: 'criada no app ao lado', mat: 'his', criado: 3, mod: 3 }))
  await am.click('[aria-label=Buscar]:visible'); await am.fill('[role=combobox]', 'criada no app'); await am.waitForTimeout(1500); await am.fill('[role=combobox]', 'criada no app ao'); await am.waitForSelector('[role=option]:has-text("Nota nova")', { timeout: 4000 }).then(() => ok(true, 'nota criada no Caderno ao lado aparece na busca da Mesa'), () => ok(false, 'nota criada ao lado aparece'))
  await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

// Um dia de uso no celular: capturar, concluir, reagendar, organizar a Entrada
const { ok, abrir } = require('./base.cjs')
;(async () => {
  const t = await abrir({ semCaderno: true })
  // Quarta-feira, 30/12/2026, 10h
  const p = await t.nova('/mesa/', p => p.clock.install({ time: new Date('2026-12-30T10:00:00-03:00') }))
  const T = () => p.innerText('main'), TA = () => p.innerText('section[aria-label=Tarefas]'), captura = async s => { await p.click('[aria-label=Capturar]'); await p.fill('dialog textarea', s); return p.innerText('dialog') }
  await p.waitForSelector('text=Comece guardando')
  await p.click('text=Comprar corda de violão sexta'); let d = await p.innerText('dialog'); ok(/Comprar corda de violão\s/.test(d) && /sexta/.test(d), 'exemplo abre a captura já entendida', d)
  await p.keyboard.press('Enter'); await p.waitForSelector('dialog', { state: 'detached' }); await p.waitForSelector('text=Próximos 7 dias'); ok(/Próximos 7 dias[\s\S]*Comprar corda de violão/.test(await TA()), 'Enter guarda e aparece nos próximos 7 dias')
  await captura('ligar para o banco 15h'); await p.click('dialog >> text=Guardar'); await p.waitForSelector('.agenda [aria-label="Ligar para o banco, 15h"]'); ok(/Para hoje[\s\S]*Ligar para o banco/.test(await TA()), 'com hora, entra na agenda de hoje e na lista', await T())
  await captura('regar as plantas todo dia'); await p.keyboard.press('Enter'); await p.waitForSelector('[aria-label="Concluir Regar as plantas"]')
  await p.click('[aria-label="Concluir Regar as plantas"]'); await p.waitForSelector('[role=status] >> text=Desfazer'); await p.waitForTimeout(200); ok(!/Para hoje[\s\S]*Regar as plantas[\s\S]*Próximos/.test(await TA()) && /Regar as plantas\s*amanhã/.test(await TA()), 'concluir a que se repete já marca a de amanhã', await T())
  await p.click('[role=status] >> text=Desfazer'); await p.waitForSelector('[aria-label="Concluir Regar as plantas"]'); ok((await TA()).match(/Regar as plantas/g).length === 1, 'desfazer volta sem deixar cópia')
  d = await captura('almoço 32,50 pix'); await p.waitForTimeout(300); ok(await p.inputValue('dialog input[inputmode=decimal]') === '32,50' && await p.locator('dialog').getByLabel('Forma').inputValue() === 'pix', 'gasto: valor e forma já vêm preenchidos', await p.locator('dialog select').evaluateAll(L => L.map(s => s.value))); await p.click('dialog >> text=Guardar')
  await captura('riff em mi menor com slide'); ok(await p.isChecked('dialog label:has-text("Nota") input'), 'sem dia nem valor, é nota'); await p.click('dialog label:has-text("Ideia")'); await p.click('dialog >> text=Guardar')
  await captura('levar violão no luthier'); await p.click('dialog label:has-text("Nota")'); await p.click('dialog >> text=Guardar'); await p.waitForSelector('text=2 itens esperam')
  // Ajuste à mão vale mais que o palpite, e continua valendo se a frase muda
  await captura('devolver livro amanhã'); await p.click('dialog >> text=Ajustar dia e hora'); await p.click('dialog >> button:text-is("Hoje")'); await p.fill('dialog textarea', 'devolver livro amanhã na biblioteca'); await p.click('dialog >> button:text-is("Guardar")'); await p.waitForSelector('[aria-label^="Concluir Devolver livro"]'); ok(/Para hoje[\s\S]*Devolver livro na biblioteca[\s\S]*Próximos/.test(await TA()), 'o dia escolhido à mão fica')
  await p.click('nav:visible >> text=Mais'); await p.click('main >> a[href="#/entrada"]'); await p.waitForSelector('h1:has-text("Entrada")'); let e = await T(); ok(/luthier/.test(e) && /Riff em mi menor/i.test(e) && !/32,50/.test(e), 'Entrada lista a nota e a ideia', e)
  await p.click('li:has-text("luthier") >> text=Virar tarefa'); await p.waitForSelector('text=Virou tarefa, sem dia.'); await p.waitForTimeout(150); ok(!/luthier/.test(await T()), 'nota vira tarefa e sai da Entrada'); await p.click('[role=status] >> text=Desfazer'); await p.waitForSelector('li:has-text("luthier")'); ok(true, 'e desfaz')
  await p.click('nav:visible >> text=Painel'); await p.click('main >> a[href="#/dinheiro"]'); await p.waitForSelector('main >> text=Lançamentos'); ok(/Saiu\s*R\$ 32,50/.test(await T()), 'o gasto está em Dinheiro, com a soma do mês', await T())
  // Tarefas: editar, repetir em alguns dias, excluir
  await p.click('nav:visible >> text=Hoje'); await p.click('section[aria-label=Tarefas] >> button:text-is("Tarefa")'); await p.fill('dialog input[maxlength="300"]', 'Aula de violão'); await p.click('dialog >> button:text-is("Hoje")'); await p.selectOption('dialog select', 'semana'); await p.click('dialog >> [aria-label=segunda]'); await p.click('dialog >> [aria-label=quarta]'); await p.click('dialog >> text=Salvar'); await p.waitForSelector('dialog', { state: 'detached' })
  let l = await TA(); ok(/Aula de violão\s*segunda\s*toda segunda/.test(l), 'repetir só às segundas leva o dia para segunda', l)
  await p.click('section[aria-label=Tarefas] >> text=Aula de violão'); await p.fill('dialog input[type=time]', '18:30'); await p.click('dialog >> text=Salvar'); await p.waitForSelector('section[aria-label=Tarefas] >> text=18h30'); ok(true, 'editar a hora')
  await p.click('section[aria-label=Tarefas] >> text=Aula de violão'); await p.click('dialog >> text=Excluir'); await p.waitForSelector('text=Foi para a lixeira.'); await p.waitForTimeout(150); ok(!/Aula de violão/.test(await T()), 'excluir')
  await p.click('[aria-label=Ajustes]:visible'); await p.click('main >> button:text-is("Lixeira")'); await p.click('[aria-label="Restaurar Aula de violão"]'); await p.waitForSelector('text=Vazia.'); ok(true, 'restaurar da lixeira')
  // Virada do dia com o app aberto: só às 4h
  await p.click('nav:visible >> text=Hoje'); await p.waitForSelector('text=Quarta, 30 de dezembro'); await p.clock.fastForward('17:00:00'); ok(/Quarta, 30/.test(await T()), 'às 3h da manhã ainda é o mesmo dia'); await p.clock.fastForward('01:01:00'); await p.waitForSelector('text=Quinta, 31 de dezembro'); await p.waitForSelector('text=Atrasadas'); ok(true, 'às 4h vira, e o que ficou para trás aparece em Atrasadas')
  await p.click('text=Passar para hoje'); await p.waitForSelector('h3:has-text("Atrasadas")', { state: 'detached' }); ok(true, 'passar tudo para hoje')
  // Compartilhar de outro app e atalho do ícone
  const s = await t.nova('/mesa/?titulo=V%C3%ADdeo&texto=ver%20sexta%2020h&link=https%3A%2F%2Fexemplo.com'); await s.waitForSelector('dialog textarea'); ok(await s.inputValue('dialog textarea') === 'Vídeo\nver sexta 20h\nhttps://exemplo.com' && !/titulo/.test(s.url()), 'texto compartilhado abre a captura', s.url()); await s.close()
  const c = await t.nova('/mesa/#/capturar'); await c.waitForSelector('dialog textarea'); ok(/#\/hoje$/.test(c.url()), 'atalho Capturar do ícone'); await c.close()
  // Busca: Ctrl+K guarda também
  await p.keyboard.press('Control+k'); await p.fill('[role=combobox]', 'pagar luz dia 10'); await p.waitForSelector('text=Guardar como tarefa'); await p.keyboard.press('Control+Enter'); await p.waitForSelector('text=Tarefa guardada para 10/01.'); ok(true, 'Ctrl+K também guarda')
  await p.keyboard.press('Control+k'); await p.fill('[role=combobox]', 'violao'); await p.waitForSelector('[role=option]:has-text("Comprar corda")'); await p.click('[role=option]:has-text("Comprar corda")'); await p.waitForSelector('dialog h2:has-text("Tarefa")'); ok(true, 'busca abre a tarefa'); await p.keyboard.press('Escape'); await p.waitForSelector('dialog', { state: 'detached' })
  // Sem o Caderno no endereço, a tela explica
  await p.click('nav:visible >> text=Faculdade'); await p.waitForTimeout(300); await p.clock.fastForward(14000); await p.waitForSelector('text=O Caderno ainda não está neste navegador', { timeout: 5000 }).then(() => ok(true, 'sem Caderno, a tela explica'), () => ok(false, 'sem Caderno, a tela explica')); await p.click('button:has-text("Mesa")'); await p.waitForSelector('text=Quinta, 31')
  await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

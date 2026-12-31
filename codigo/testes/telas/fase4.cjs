// node testes/telas/fase4.cjs <habitos|metas|semana|pin|elo|velha> [pc]: hábitos, metas e revisão da semana de ponta a ponta. Começa na quarta, 30/12/2026. "velha" precisa de MESA_ANTIGA com a versão da fase 3
const { abrir, ok, semear } = require('./base.cjs')
const [parte = 'habitos', pc] = process.argv.slice(2)
;(async () => {
  const a = await abrir({ pc: !!pc, semCaderno: parte !== 'elo' })
  const nova = a.pastas.mesa; if (parte === 'velha') a.pastas.mesa = process.env.MESA_ANTIGA
  const p = await a.nova('/mesa/', p => p.clock.install({ time: new Date('2026-12-30T10:00:00-03:00') }))
  const tudo = t => p.evaluate(t => new Promise(r => { const q = indexedDB.open('mesa'); q.onsuccess = () => { const o = q.result.transaction(t).objectStore(t).getAll(); o.onsuccess = () => { q.result.close(); r(o.result) } } }), t)
  const linhas = async (b, lixo) => (await tudo('linhas')).filter(l => l.base === b && (lixo || !l.lixo))
  const vai = async (h, ms = 250) => { await p.evaluate(h => { location.hash = '#/' + h }, h); await p.waitForTimeout(ms) }
  // Abre o módulo e espera as planilhas dele existirem
  const monta = async (h, base) => { await vai(h); for (let i = 0; i < 40 && !(await tudo('bases')).some(x => x.id === base); i++) await p.waitForTimeout(100); await p.waitForTimeout(150) }
  const texto = s => p.locator(s || 'main').last().innerText()
  const b = (t, onde = 'main') => p.locator(`${onde} button`).filter({ hasText: t }).first()
  const fechou = () => p.waitForSelector('dialog[open]', { state: 'detached' })
  const campo = t => p.locator('dialog[open] label').filter({ hasText: t }).locator('input, select, textarea').first()
  const poe = (base, id, v, criado = 1) => p.evaluate(([base, id, v, criado]) => new Promise(r => { const q = indexedDB.open('mesa'); q.onsuccess = () => { const T = q.result.transaction('linhas', 'readwrite'); T.objectStore('linhas').put({ id, base, ordem: 5000 + Math.random(), criado, mod: 1, v }); T.oncomplete = () => { q.result.close(); r() } } }), [base, id, v, criado])
  const novaMeta = async (nome, mais) => { await vai('metas'); await b('Nova meta').click(); await campo('O que você quer').fill(nome); await p.waitForTimeout(80); if (mais) await mais(); await b('Guardar', 'dialog').click(); await fechou(); await p.waitForFunction(() => /^#\/metas\/./.test(location.hash)); await p.waitForTimeout(200); return p.evaluate(() => location.hash.slice(8)) }

  const captura = async t => { await p.locator('button:visible', { hasText: 'Capturar' }).or(p.locator('button[aria-label="Capturar"]:visible')).first().click(); await p.fill('dialog textarea', t); await p.waitForTimeout(150); await p.locator('dialog button[type=submit], dialog button', { hasText: 'Guardar' }).last().click(); await fechou() }

  if (parte === 'habitos') {
    await vai('habitos'); await p.waitForSelector('text=Ou comece por um destes')
    await b('Beber água').click(); await p.waitForSelector('text=todo dia, 8 copos'); ok(true, 'um toque cria o hábito sugerido')
    await b('Novo').click(); await campo('O que você quer fazer').fill('Alongar'); await b('Guardar', 'dialog').click(); await fechou(); await vai('habitos')
    let H = await linhas('m-habitos'); ok(H.length === 2 && H.every(h => h.v.ini === '2026-12-30'), 'começam hoje', H.map(h => h.v))
    const al = H.find(h => h.v.nome === 'Alongar').id, agua = H.find(h => h.v.nome === 'Beber água').id
    // Marcar e desmarcar na semana, em dia passado também
    const dia = (nome, d) => p.locator('main li').filter({ hasText: nome }).locator(`button[aria-label*="${d}"]`).first()
    await dia('Alongar', '30').click(); await p.waitForTimeout(150); ok((await linhas('m-marcas')).filter(l => l.v.habito[0] === al).length === 1, 'marcar guarda um dia')
    await dia('Alongar', '30').click(); await p.waitForTimeout(150); ok(!(await linhas('m-marcas')).some(l => l.v.habito[0] === al && l.v.n), 'tocar de novo desmarca', await linhas('m-marcas'))
    for (const d of ['28', '29', '30']) { await dia('Alongar', d).click(); await p.waitForTimeout(100) }
    ok(/3 dias/.test(await texto()), 'três dias seguidos, dois deles marcados depois', await texto())
    // Quantidade
    await vai('hoje'); ok(/Hábitos\s+1 de 2 hoje/.test(await texto()) && /0 de 8 copos/.test(await texto()), 'Hoje mostra os hábitos', await texto())
    await p.locator('main button[aria-label^="Mais 1"]').first().click(); await p.waitForTimeout(150); ok(/1 de 8 copos/.test(await texto()), 'um toque soma um copo', await texto())
    await b('Quanto').click(); await b('Fiz tudo', 'dialog').click(); await fechou(); await p.waitForTimeout(150); ok(/Hábitos\s+2 de 2 hoje/.test(await texto()), 'fiz tudo completa', await texto())
    // Descanso planejado não quebra a sequência
    await vai('habitos'); await b('Planejar').click(); await campo('De').fill('2026-12-31'); await campo('Até').fill('2027-01-02'); await campo('Motivo').fill('Viagem'); await b('Guardar', 'dialog').click(); await fechou()
    ok(/Viagem/.test(await texto()), 'descanso aparece na lista')
    await p.clock.setFixedTime(new Date('2027-01-03T10:00:00-03:00')); await p.reload(); await p.waitForSelector('text=Alongar'); await p.waitForTimeout(300)
    ok(/Alongar[\s\S]*?3 dias/.test(await texto()), 'depois de três dias de descanso a sequência continua', await texto())
    await vai('habitos/' + al); await p.locator('main svg[role=img]').focus(); await p.keyboard.press('ArrowLeft'); ok(/descanso/i.test(await texto()), 'o mapa mostra o dia de descanso', await texto())
    await b('Pausar').click(); await p.waitForTimeout(150); await vai('hoje'); ok(!/Alongar/.test(await texto()), 'pausado não aparece no Hoje'); await vai('habitos/' + al); await b('Retomar').click(); await p.waitForTimeout(150); await vai('hoje'); ok(/Alongar/.test(await texto()), 'retomado volta')
    // Marca sozinho a partir de outro módulo
    await vai('habitos/novo'); await campo('O que você quer fazer').fill('Correr'); await b('Corrida', 'dialog').click(); await b('Guardar', 'dialog').click(); await fechou(); await vai('treino'); await b('Usar esta semana').click(); await p.waitForSelector('text=Esta semana'); await b(/^ ?Treino/).click(); await b(/^Corrida/, 'dialog').click(); await p.locator('dialog input').first().fill('5'); await p.locator('dialog input').nth(1).fill('30'); await b('Guardar', 'dialog').click(); await fechou()
    await vai('hoje', 400); const c = p.locator('main li').filter({ hasText: 'Correr' }).last(); ok(await c.locator('[aria-checked=true], [aria-pressed=true], input:checked').count() > 0, 'corrida registrada marca o hábito sozinha', await c.innerHTML())
    await vai('habitos/' + agua); await b('Excluir').click(); await p.waitForTimeout(200); ok((await linhas('m-habitos')).length === 2, 'excluir manda para a lixeira'); await b('Desfazer', 'body').click(); await p.waitForTimeout(200); ok((await linhas('m-habitos')).length === 3, 'desfazer traz de volta')
  }

  if (parte === 'metas') {
    await vai('metas'); await p.waitForSelector('text=Escreva do seu jeito'); await b('Correr 40 km por mês').click(); await p.waitForTimeout(100)
    ok((await campo('Como medir').inputValue()) === 'km' && (await campo('Alvo').inputValue()) === '40' && /01\/12 a 31\/12, e recomeça/.test(await texto('dialog')), 'o nome já diz medida, alvo e prazo', await texto('dialog'))
    await b('Guardar', 'dialog').click(); await fechou(); await p.waitForTimeout(300); const km = await p.evaluate(() => location.hash.slice(8))
    ok(/0 de 40 km/.test(await texto()), 'abre a meta criada, mesmo sem nunca ter aberto o Treino', await texto()); await monta('treino', 'm-corridas'); await vai('metas/' + km)
    await poe('m-corridas', 'c1', { data: '2026-12-20', km: 12.5, min: 70 }); await poe('m-corridas', 'c0', { data: '2026-11-20', km: 30, min: 170 }); await p.reload(); await p.waitForSelector('text=12,5 de 40 km'); ok(true, 'os km do mês entram sozinhos')
    ok(/Meses anteriores e este/.test(await texto()), 'mostra o mês anterior', await texto())
    // Cascata e laço
    const ano = await novaMeta('Correr 500 km em 2027'); let M = await linhas('m-metas'); const mAno = M.find(l => l.id === ano).v; ok(mAno.medida === 'km' && mAno.alvo === 500 && mAno.ini === '2027-01-01' && mAno.fim === '2027-12-31', 'meta do ano que vem', mAno)
    await vai('metas/' + km); await b('Mudar').click(); await campo('Faz parte de').selectOption(ano); await b('Guardar', 'dialog').click(); await fechou()
    await vai('metas/' + ano); ok(/Correr 40 km/.test(await texto()), 'a meta menor aparece dentro da maior'); await b('Mudar').click(); ok(!(await campo('Faz parte de').count()) || !(await campo('Faz parte de').locator('option').allInnerTexts()).some(t => /40 km/.test(t)), 'a maior não pode entrar dentro da menor'); await p.keyboard.press('Escape'); await fechou()
    // À mão
    const liv = await novaMeta('Ler 12 livros este ano'); await b('Anotar').click(); await campo('Quanto a mais').fill('2'); await b('Guardar', 'dialog').click(); await fechou(); await p.waitForSelector('text=2 de 12 livros'); ok(true, 'anotar soma')
    await b('Anotar').click(); await campo('Quanto a mais').fill('1'); await campo('Dia').fill('2026-12-10'); await b('Guardar', 'dialog').click(); await fechou(); await p.waitForSelector('text=3 de 12 livros'); ok(true, 'somar em um dia passado sobe o total de hoje também')
    await b('Anotar').click(); await b('Dizer o total', 'dialog').or(p.locator('dialog label', { hasText: 'Dizer o total' })).first().click(); await campo('Total de agora').fill('5'); await b('Guardar', 'dialog').click(); await fechou(); await p.waitForSelector('text=5 de 12 livros'); ok(true, 'dizer o total troca')
    // Repartir
    await vai('metas/' + ano); await b('Repartir').click(); await b('Por trimestre', 'dialog').click(); await fechou(); await p.waitForTimeout(200); M = (await linhas('m-metas')).filter(l => l.v.mae?.[0] === ano && l.v.alcance === 'trimestre'); ok(M.length === 4 && M.reduce((s, l) => s + l.v.alvo, 0) === 500, 'repartir cria quatro trimestres que somam o total', M.map(l => l.v))
    // Por tarefas
    const q = await novaMeta('Organizar o quarto', async () => { await campo('Como medir').selectOption('marcos') }); await b('Tarefa').click(); await campo('O que é').fill('Doar roupas'); ok((await campo('Meta').inputValue()) === q, 'a tarefa nova já vem ligada à meta'); await p.locator('dialog[open] button[type=submit]').click(); await fechou(); await p.waitForSelector('text=0 de 1'); await p.locator('main li').filter({ hasText: 'Doar roupas' }).locator('button').first().click(); await p.waitForSelector('text=1 de 1'); ok(/Chegou lá/.test(await texto()), 'concluir a tarefa completa a meta', await texto())
    await b('Concluir').click(); await p.waitForSelector('button:has-text("Reabrir")'); await vai('metas'); ok(!/Organizar o quarto/.test(await texto('main ul')), 'a concluída sai das ativas'); await p.locator('main label', { hasText: 'Concluídas' }).click(); ok(/Organizar o quarto/.test(await texto()), 'e fica em Concluídas')
    // Parada há mais de 14 dias aparece no Hoje
    await p.clock.setFixedTime(new Date('2027-01-20T10:00:00-03:00')); await poe('m-metas', 'mp', { nome: 'Aprender 3 acordes novos', alcance: 'trimestre', ini: '2027-01-01', fim: '2027-03-31', medida: 'mao', alvo: 3, estado: 'ativa' }); await p.reload(); await vai('hoje', 600)
    ok(/Aprender 3 acordes novos[\s\S]*Parada[\s\S]*sem andar há 19 dias/.test(await texto()), 'meta sem andar há mais de 14 dias aparece no Hoje', await texto())
    ok(/Ler 12 livros[\s\S]*Prazo passou/.test(await texto()), 'prazo vencido também', await texto())
    // Planilha dele como medida
    await vai('metas'); await b('Nova meta').click(); await campo('O que você quer').fill('Meta de planilha'); await campo('Como medir').selectOption('planilha'); await campo('Qual planilha').selectOption({ label: 'Corridas' }).catch(async () => ok(false, 'planilha na lista', await campo('Qual planilha').innerText())); await campo('Conta').selectOption('soma'); ok((await campo('Da coluna').locator('option').count()) > 0, 'escolhe a coluna'); await campo('Alvo').fill('abc'); await b('Guardar', 'dialog').click(); ok(/número/.test(await texto('dialog')), 'alvo que não é número avisa'); await campo('Alvo').fill('1.000'); await b('Guardar', 'dialog').click(); await fechou(); await p.waitForTimeout(200); ok((await linhas('m-metas')).find(l => l.v.nome === 'Meta de planilha')?.v.alvo === 1000, 'mil com ponto é mil')
    await vai('metas'); await p.locator(`${pc ? 'nav button' : 'header button, button[aria-label="Buscar"]'}`).filter({ hasText: pc ? 'Buscar' : '' }).first().click(); await p.waitForSelector('dialog[open] input'); await p.fill('dialog[open] input', 'acordes'); await p.waitForTimeout(500); ok(/Aprender 3 acordes novos/.test(await texto('dialog')) && /Meta/.test(await texto('dialog')), 'a busca acha a meta', await texto('dialog'))
  }

  if (parte === 'semana') {
    await p.evaluate(() => 1); await vai('tarefas')
    await p.evaluate(() => new Promise(r => { const q = indexedDB.open('mesa'); q.onsuccess = () => { const T = q.result.transaction('tarefas', 'readwrite'), s = T.objectStore('tarefas'); const t = (id, v) => s.put({ id, criado: 1, mod: 1, estado: 'aberta', ...v }); t('t1', { titulo: 'Feita na terça', estado: 'feita', feitaEm: Date.UTC(2026, 11, 29, 15) }); t('t2', { titulo: 'Atrasada A', vence: '2026-12-20' }); t('t3', { titulo: 'Atrasada B', vence: '2026-12-21', hora: '10:00' }); t('t4', { titulo: 'Atrasada C', vence: '2026-12-22' }); t('t5', { titulo: 'Atrasada D', vence: '2026-12-23' }); T.oncomplete = () => { q.result.close(); r() } } }))
    for (const [u, x] of [['treino', 'm-corridas'], ['foco', 'm-focos'], ['metas', 'm-metas'], ['habitos', 'm-habitos'], ['semana', 'm-semanas']]) await monta(u, x); await poe('m-corridas', 'c1', { data: '2026-12-29', km: 7, min: 40 }); await poe('m-focos', 'f1', { data: '2026-12-29', hora: '10:00', min: 90, sobre: 'Anatomia' }); await poe('m-focos', 'f0', { data: '2026-12-22', hora: '10:00', min: 30, sobre: 'Anatomia' }); await poe('m-metas', 'mp', { nome: 'Meta esquecida', alcance: 'ano', ini: '2026-01-01', fim: '2026-12-31', medida: 'mao', alvo: 3, estado: 'ativa' })
    await vai('hoje'); ok(!/Rever/.test(await texto()), 'quarta-feira não convida')
    await p.clock.setFixedTime(new Date('2027-01-02T10:00:00-03:00')); await p.reload(); await p.waitForSelector('text=Rever esta semana'); ok(true, 'no sábado o Hoje convida')
    await b('Começar').click(); await p.waitForSelector('h1:has-text("Vitórias")'); let t = await texto(); ok(/1 tarefa feita/.test(t) && /Feita na terça/.test(t) && /1 h 30 min de foco/.test(t) && /7 km de corrida/.test(t), 'vitórias da semana', t)
    await p.locator('main textarea').fill('Fiz a prova'); await b('Próximo').click(); await p.waitForSelector('h1:has-text("Números")'); t = await texto(); ok(/Tempo de foco[\s\S]*1 h 30 min[\s\S]*1 h a mais[\s\S]*30 min/.test(t), 'números contra a semana anterior', t)
    ok((await linhas('m-semanas'))[0]?.v.vitorias === 'Fiz a prova', 'o que se escreve é guardado ao mudar de passo', await linhas('m-semanas'))
    await b('Próximo').click(); await p.waitForSelector('text=4 tarefas passaram'); const li = x => p.locator('main li').filter({ hasText: x })
    await li('Atrasada A').locator('button', { hasText: 'Hoje' }).click(); await li('Atrasada A').waitFor({ state: 'detached' }); await li('Atrasada B').locator('button', { hasText: 'Sem dia' }).click(); await li('Atrasada B').waitFor({ state: 'detached' }); await li('Atrasada C').locator('button', { hasText: 'Descartar' }).click(); await li('Atrasada C').waitFor({ state: 'detached' }); await li('Atrasada D').locator('button', { hasText: 'Segunda' }).click(); await p.waitForSelector('text=Nenhuma tarefa atrasada')
    let T = Object.fromEntries((await tudo('tarefas')).map(x => [x.id, x])); ok(T.t2.vence === '2027-01-02' && !T.t3.vence && !T.t3.hora && T.t4.lixo && T.t5.vence === '2027-01-04', 'cada atrasada foi para onde se pediu', T)
    await b('Próximo').click(); await p.waitForSelector('text=Meta esquecida'); ok(/Prazo passou/.test(await texto()), 'meta vencida aparece'); await b('Arquivar').click(); await p.waitForTimeout(200); ok((await linhas('m-metas'))[0].v.estado === 'guardada', 'arquivar guarda')
    await b('Próximo').click(); await p.waitForSelector('h1:has-text("Reflexão")'); await b('Boa').click(); await p.locator('main textarea').fill('Semana puxada, mas boa'); await p.locator('main input').nth(0).fill('Estudar para a prova'); await p.locator('main input').nth(2).fill('Ligar para a avó'); await p.clock.runFor(400).catch(() => {}); await p.waitForTimeout(500)
    await p.reload(); await p.waitForSelector('h1:has-text("Reflexão")'); ok((await p.locator('main textarea').inputValue()) === 'Semana puxada, mas boa', 'fechar no meio não perde o que foi escrito', await p.locator('main textarea').inputValue())
    await b('Concluir a revisão').click(); await p.waitForSelector('text=Você já reviu'); T = (await tudo('tarefas')).filter(x => x.id.startsWith('sem-')); ok(T.length === 2 && T.every(x => x.vence === '2027-01-04'), 'prioridades viram tarefas de segunda', T)
    const [s] = await linhas('m-semanas'); ok(s.v.como === 'boa' && s.v.feita === '2027-01-02' && s.v.km === 7 && s.v.foco === 90, 'revisão guardada com os números', s.v)
    ok(/Semana puxada/.test(await texto()), 'e fica na lista'); await b('Abrir de novo').click(); await vai('semana/rever-2026-12-28/5'); await b('Concluir a revisão').click(); await p.waitForSelector('text=Você já reviu'); ok((await tudo('tarefas')).filter(x => x.id.startsWith('sem-')).length === 2, 'concluir de novo não repete as tarefas')
    await vai('hoje', 400); ok(!/Rever esta semana/.test(await texto()), 'depois de revista, o convite some')
    await p.clock.setFixedTime(new Date('2027-01-11T10:00:00-03:00')); await p.reload(); await p.waitForSelector('text=Rever a semana passada'); await b('Pular').click(); await p.waitForSelector('text=Rever a semana passada', { state: 'detached' }); await p.reload(); await p.waitForTimeout(600); ok(!/Rever a semana/.test(await texto()), 'pular vale para a semana toda')
    await vai('semana', 500); ok((await p.locator('main svg[role=img]').count()) >= 3, 'gráficos automáticos'); for (const x of ['6 meses', '1 ano']) { await p.locator('main label', { hasText: x }).click(); await p.waitForTimeout(200) } ok(/por mês/.test(await texto()), 'um ano por mês')
    await vai('semana/rever-lixo/9'); ok(/Semana/.test(await texto('h1')), 'endereço errado cai na tela da semana')
  }

  if (parte === 'pin') {
    await monta('dinheiro', 'm-dinheiro'); await poe('m-dinheiro', 'd1', { data: '2026-12-29', descricao: 'Mercado', valor: -5000, categoria: 'alimentacao' }); await poe('m-dinheiro', 'd2', { data: '2026-12-29', descricao: 'Bolsa', valor: 90000 })
    const g = await novaMeta('Gastar no máximo R$ 800 por mês'); await p.reload(); await p.waitForSelector('text=R$ 50,00 de R$ 800,00'); ok(true, 'limite de gasto conta os gastos do mês')
    await vai('ajustes'); await b(/Criar PIN|Criar um PIN|PIN/).click(); const I = p.locator('dialog[open] input'); for (let i = 0; i < (await I.count()); i++) await I.nth(i).fill('4826'); await p.locator('dialog[open] button[type=submit]').click(); await fechou().catch(() => {}); await p.reload(); await p.waitForTimeout(500)
    await vai('metas', 500); let t = await texto(); ok(!/Gastar no máximo/.test(t) && !/R\$/.test(t) && /escondida/.test(t), 'com o PIN, a meta de dinheiro some da lista', t)
    await vai('metas/' + g, 500); ok(!/R\$ 50/.test(await texto()), 'nem pelo endereço', await texto()); await vai('hoje', 500); ok(!/R\$/.test(await texto()), 'nem no Hoje', await texto())
    await vai('semana', 600); t = await texto(); ok(!/Gastos por|Entrou por/.test(t), 'nem nos gráficos', t); for (const i of [1, 2, 4]) { await vai('semana/rever-2026-12-28/' + i, 400); t = await texto(); ok(!/R\$|Gastar/.test(t), 'nem no passo ' + i, t) }
    await vai('tarefas'); await b(/Tarefa|Nova/).click(); await p.waitForSelector('dialog[open]'); ok(!/Gastar/.test(await texto('dialog')), 'nem ao criar tarefa'); await p.keyboard.press('Escape'); await fechou()
    await p.keyboard.press('Control+k'); await p.waitForSelector('dialog[open] input'); await p.fill('dialog[open] input', 'gastar no maximo'); await p.waitForTimeout(500); ok(!/800/.test(await texto('dialog')), 'nem na busca', await texto('dialog'))
  }

  if (parte === 'elo') {
    await vai('habitos'); await b('Revisar os cartões').click(); await p.waitForSelector('text=todo dia, marca sozinho'); const m = await novaMeta('Revisar 100 cartões por semana'); ok((await linhas('m-metas'))[0].v.medida === 'cartoes', 'meta de cartões', (await linhas('m-metas'))[0].v)
    await vai('faculdade', 500); const f = await a.dentro(p); await semear(f)
    await f.evaluate(async () => { Loja.por('dias', { id: '2026-12-28', n: 40, ms: 600000 }); Loja.por('dias', { id: '2026-12-29', n: 20, tr: 10, ms: 480000 }); Loja.por('dias', { id: '2025-01-01', n: 9, ms: 1 }); while (Loja.pendente) await new Promise(r => setTimeout(r, 30)); Elo.mudou() })
    await p.clock.runFor(1500).catch(() => {}); await p.waitForTimeout(1200); await vai('metas/' + m, 500); ok(/70 de 100 cartões/.test(await texto()), 'os cartões do Caderno entram na meta', await texto())
    await vai('habitos', 400); ok((await p.locator('main li').filter({ hasText: 'Revisar os cartões' }).locator('button[aria-label*="28"], button[aria-label*="29"]').count()) >= 1 && /2 dias/.test(await texto()), 'e marcam o hábito', await texto())
    await vai('semana/rever-2026-12-28/1', 400); ok(/70 cartões revisados/.test(await texto()), 'e entram nas vitórias', await texto())
    const r = await p.evaluate(() => new Promise(r => { const q = indexedDB.open('elo'); q.onsuccess = () => { const o = q.result.transaction('caderno').objectStore('caderno').get('resumo'); o.onsuccess = () => r(o.result.estudo) } })); ok(r['2026-12-29'][0] === 30 && r['2026-12-29'][1] === 8 && !r['2025-01-01'], 'o resumo leva só o último ano', r)
  }
  if (parte === 'velha') {
    // Quem usava a versão anterior: tudo no lugar, módulos novos vazios, backup antigo entra
    await monta('treino', 'm-treinos'); await b('Usar esta semana').click(); await p.waitForTimeout(300); await monta('dinheiro', 'm-dinheiro'); await monta('musicas', 'm-musicas'); await poe('m-dinheiro', 'd1', { data: '2026-12-29', descricao: 'Mercado', valor: -5000 }); await poe('m-corridas', 'c1', { data: '2026-12-29', km: 7, min: 40 })
    await vai('tarefas'); await captura('entregar trabalho toda sexta'); await captura('comprar pão'); const antes = { t: (await tudo('tarefas')).length, l: (await tudo('linhas')).length, p: (await tudo('paginas')).length }; ok(antes.t === 2 && antes.l > 10, 'dados na versão antiga', antes)
    await vai('ajustes'); const [d] = await Promise.all([p.waitForEvent('download'), b(/Salvar backup|Salvar agora|Backup/).click()]); const arq = require('os').tmpdir() + '/mesa-v3' + (pc || '') + '.zip'; await d.saveAs(arq)
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await vai('ajustes'); await p.reload(); await p.waitForSelector('text=Procurar atualização'); a.pastas.mesa = nova; const js = require('fs').readdirSync(nova + '/assets').find(x => /^index-.*js$/.test(x)); await p.click('text=Procurar atualização'); await p.waitForFunction(js => document.querySelector('script[type=module]')?.src.includes(js), js, { timeout: 15000 }); await p.waitForSelector('main')
    await vai('painel', 500); ok(/Psicóloga/.test(await p.locator('body').innerText()), 'a versão nova entrou')
    const depois = { t: (await tudo('tarefas')).length, l: (await tudo('linhas')).length, p: (await tudo('paginas')).length }; ok(depois.t === antes.t && depois.l === antes.l && depois.p === antes.p, 'nada se perdeu nem foi criado sem pedir', [antes, depois])
    await vai('hoje', 600); ok(!/Hábitos,|Metas/.test(await texto()), 'Hoje continua igual para quem não criou nada', await texto())
    const km = await novaMeta('Correr 40 km por mês'); ok(/7 de 40 km/.test(await texto()), 'a corrida antiga entra na meta nova', await texto())
    await vai('ajustes'); const s = p.locator('input[type=file]').first(); await s.setInputFiles(arq); await p.waitForTimeout(1200); const D = p.locator('dialog[open]'); if (await D.count()) await D.locator('button').filter({ hasText: /Juntar|Restaurar|Trazer|Substituir/ }).first().click(); await p.waitForTimeout(1500); await p.reload(); await p.waitForTimeout(700); ok((await tudo('tarefas')).length === 2, 'o backup da versão antiga entra', (await tudo('tarefas')).length); void km
  }
  await a.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

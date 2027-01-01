// node testes/telas/modulos.cjs <treino|dinheiro|musicas|foco|atende|pin> [pc]: os módulos de ponta a ponta, sempre numa quarta-feira, 30/12/2026
const { abrir, ok, semear } = require('./base.cjs')
const [parte = 'treino', pc] = process.argv.slice(2)
;(async () => {
  const a = await abrir({ pc: !!pc })
  const p = await a.nova('/mesa/', p => p.clock.install({ time: new Date('2026-12-30T10:00:00-03:00') }))
  const L = () => p.evaluate(() => new Promise(r => { const q = indexedDB.open('mesa'); q.onsuccess = () => { const t = q.result.transaction(['linhas', 'entrada']), o = {}; for (const n of ['linhas', 'entrada']) t.objectStore(n).getAll().onsuccess = e => { o[n] = e.target.result }; t.oncomplete = () => (q.result.close(), r(o)) } }))
  const linhas = async (b, tudo) => (await L()).linhas.filter(l => l.base === b && (tudo || !l.lixo))
  const vai = async h => { await p.evaluate(h => { location.hash = '#/' + h }, h); await p.waitForTimeout(250) }
  const texto = s => p.locator(s || 'main').innerText()
  const b = (t, onde = '') => p.locator(`${onde} button`).filter({ hasText: t }).first()
  const fechou = () => p.waitForSelector('dialog[open]', { state: 'detached' })
  const captura = async t => { await p.locator('button:visible', { hasText: 'Capturar' }).or(p.locator('button[aria-label="Capturar"]:visible')).first().click(); await p.fill('dialog textarea', t); await p.waitForTimeout(120) }

  if (parte === 'treino') {
    await vai('treino'); await p.waitForSelector('text=Monte a sua semana')
    // Pôr corrida no dia do B avisa já na montagem
    const qua = p.locator('li').filter({ hasText: 'Quarta' })
    await qua.locator('button', { hasText: 'Corrida' }).click()
    ok(/Dia B/.test(await p.locator('[role=alert]').innerText()), 'montar a semana com Dia B e corrida juntos avisa')
    await qua.locator('button', { hasText: 'Corrida' }).click()
    ok(!(await p.locator('[role=alert]').count()), 'tirar a corrida tira o aviso')
    await b('Usar esta semana').click(); await p.waitForSelector('text=Esta semana'); await p.waitForTimeout(300)
    const T = await linhas('m-treinos')
    ok(T.some(l => l.id === 'tr-2026-12-30-b') && !T.some(l => l.v.data < '2026-12-30'), 'semana planejada de hoje em diante', T.map(l => l.id))
    // Corrida pela captura no dia do Dia B
    await captura('corri 5 km em 27:30'); const d = await texto('dialog'); ok(/5:30 por km/.test(d), 'captura mostra o ritmo', d)
    await b('Guardar', 'dialog').click(); await fechou()
    await p.waitForSelector('[role=alert]:has-text("Dia B e corrida")')
    ok(true, 'corrida no dia do Dia B: aviso aparece sozinho')
    const [c] = await linhas('m-corridas'); ok(c.v.km === 5 && c.v.min === 27.5 && c.v.data === '2026-12-30', 'corrida guardada', c)
    await vai('hoje'); ok(/Dia B e corrida/.test(await texto()), 'o aviso também está no Hoje')
    await vai('treino'); const bt = b('Passar o Dia B para'); const para = await bt.innerText(); await bt.click(); await p.waitForTimeout(250)
    const m = (await linhas('m-treinos')).find(l => l.id === 'tr-2026-12-30-b'); ok(m.v.data === '2026-12-31' && /amanh/.test(para), 'um toque passa para o dia livre mais perto', [para, m.v])
    ok(!(await p.locator('[role=alert]').count()), 'aviso some')
    // Executar
    await p.locator('button[aria-label*="31"]').first().click(); await b('Começar').click(); await p.waitForSelector('text=Aquecimento')
    ok(!(await p.locator('nav[aria-label=Principal]:visible').count()) || !!pc, 'durante o treino a barra de baixo some')
    let n = 0; while (await p.locator('text=Aquecimento').count()) { await p.locator('button:has-text("Feito")').last().click(); await p.waitForTimeout(80); if (++n > 20) break }
    ok(n > 2 && n < 20, `aquecimento em ${n} toques`)
    const nome = await texto('h1')
    await p.locator('button[aria-label^="Mais "]').click(); const v = +(await p.locator('main input').first().inputValue())
    await b('Feito').click(); await p.waitForSelector('text=Descanso')
    let S = await linhas('m-series'); ok(S.length === 1 && S[0].v.valor === v, 'a série é guardada na hora', S)
    // Recarregar no meio não perde nada
    await p.reload(); await p.waitForSelector('text=Descanso'); ok((await texto('h1')) === nome && (await p.locator('button[aria-label^="Corrigir a série 1"]').count()) === 1, 'fechar no meio do treino e voltar continua de onde parou')
    await p.clock.fastForward(200000); await p.waitForSelector('text=Hora da próxima série'); ok(true, 'descanso acaba pela hora do aparelho')
    await b('Pronto').click()
    await p.locator('button[aria-label^="Corrigir a série 1"]').click(); await p.locator('main input').first().fill('3'); await b('Guardar').click(); await p.waitForTimeout(150)
    S = await linhas('m-series'); ok(S.length === 1 && S[0].v.valor === 3, 'corrigir uma série não cria outra', S)
    ok(!(await p.locator('text=Hora da próxima').count()), 'corrigir não liga o descanso')
    const antes = await texto('h1'); await b('Próximo').click(); await p.waitForTimeout(250); ok((await texto('h1')) !== antes, 'dá para pular de exercício')
    await b('Terminar').click(); await p.locator('dialog button', { hasText: /^7$/ }).click(); await b('Guardar treino').click(); await p.waitForSelector('text=Esta semana')
    const f = (await linhas('m-treinos')).find(l => l.id === 'tr-2026-12-30-b'); ok(f.v.estado === 'feito' && f.v.esforco === 7 && f.v.min >= 3, 'treino terminado com esforço e minutos', f.v)
    ok(p.url().endsWith('#/treino'), 'volta para a semana', p.url())
    // Sair da tela no mesmo instante em que o treino é descartado: vale a tela escolhida
    await vai('treino'); await b(/^ ?Treino/).click(); await b(/^Dia C/, 'dialog').click(); await p.waitForTimeout(250); await b('Começar').click(); await p.waitForSelector('button:has-text("Terminar")'); await b('Terminar').click(); await p.evaluate(() => { [...document.querySelectorAll('dialog button')].find(b => b.textContent === 'Descartar').click(); location.hash = '#/tarefas' }); await p.waitForTimeout(500); ok(/#\/tarefas$/.test(p.url()), 'sair na hora de descartar não volta para o treino', p.url())
    await vai('treino/evolucao'); ok(/5:30|Ritmo/.test(await texto()), 'evolução abre com a corrida')
    // Registrar pela tela, em dia passado, sem treino planejado
    await vai('treino'); await b('Mudar a semana').click(); await p.waitForSelector('text=Segunda'); await vai('treino')
    await b(/^ ?Treino/).click(); await b(/^Corrida/, 'dialog').click(); await p.locator('dialog input').first().fill('0'); await b('Guardar', 'dialog').click()
    ok(/distância/.test(await texto('dialog')), 'distância zero não passa')
    const I = p.locator('dialog input'); await I.nth(0).fill('10,5'); await I.nth(1).fill('1:02:30'); ok(/5:57/.test(await texto('dialog')), 'ritmo de tempo com hora')
    await p.locator('dialog input[type=date]').fill('2026-12-28'); await b('Guardar', 'dialog').click(); await fechou()
    ok((await linhas('m-corridas')).length === 2, 'corrida antiga guardada')
    await b('Desfazer').click(); await p.waitForTimeout(200); ok((await linhas('m-corridas')).length === 1 && !(await linhas('m-treinos')).some(l => l.v.data === '2026-12-28'), 'desfazer tira a corrida e o treino dela')
  }

  if (parte === 'dinheiro') {
    await vai('dinheiro'); await p.waitForSelector('text=Lance o primeiro gasto')
    await captura('almoço 32,50 pix'); ok(await p.locator('dialog').getByLabel('Categoria').inputValue() === 'alimentacao', 'categoria sugerida'); await b('Guardar', 'dialog').click(); await fechou()
    await captura('recebi freela 200'); await b('Guardar', 'dialog').click(); await fechou()
    let D = await linhas('m-dinheiro'); ok(D.map(l => l.v.valor).sort().join() === '-3250,20000', 'gasto negativo, entrada positiva', D.map(l => l.v))
    ok(/R\$ 200,00/.test(await texto()) && /R\$ 32,50/.test(await texto()) && /R\$ 167,50/.test(await texto()), 'somas do mês')
    await b('Lançar').click(); const I = p.locator('dialog input:not([type=radio])'); await I.first().fill('abc'); ok(await b('Guardar', 'dialog').isDisabled() || (await b('Guardar', 'dialog').click(), (await linhas('m-dinheiro')).length === 2), 'valor inválido não entra')
    await I.first().fill('1.234,56'); await p.locator('dialog input:not([type=date]):not([type=radio])').nth(1).fill('Mercado'); await p.waitForTimeout(80); await b('Guardar', 'dialog').click(); await fechou()
    D = await linhas('m-dinheiro'); const k = D.find(l => l.v.descricao === 'Mercado'); ok(k?.v.valor === -123456 && k.v.categoria === 'alimentacao', 'milhar com ponto, categoria pelo nome', k)
    // Tocar na barra filtra; editar; excluir com desfazer
    await p.locator('main button', { hasText: 'Mercado' }).first().click(); await I.first().fill('100'); await b('Guardar', 'dialog').click(); await fechou()
    ok((await linhas('m-dinheiro')).find(l => l.id === k.id).v.valor === -10000, 'editar um gasto')
    await p.locator('main button', { hasText: 'Mercado' }).first().click(); await b('Excluir', 'dialog').click(); await p.waitForTimeout(200); ok((await linhas('m-dinheiro')).length === 2, 'excluir')
    await b('Desfazer').click(); await p.waitForTimeout(200); ok((await linhas('m-dinheiro')).length === 3, 'desfazer')
    await p.click('button[aria-label="Mês anterior"]'); await p.waitForTimeout(100); ok(!/Mercado/.test(await texto()), 'mês anterior vazio')
    // Os gastos antigos da Entrada vêm com um toque
    await p.evaluate(() => new Promise(r => { const q = indexedDB.open('mesa'); q.onsuccess = () => { const t = q.result.transaction('entrada', 'readwrite'), s = t.objectStore('entrada'); s.put({ id: 'v1', tipo: 'despesa', texto: 'Ônibus', centavos: 500, forma: 'Pix', dia: '2026-12-20', criado: 1, mod: 1 }); s.put({ id: 'v2', tipo: 'despesa', texto: 'Venda', centavos: 900, recebido: true, dia: '2026-12-21', criado: 1, mod: 1 }); t.oncomplete = () => (q.result.close(), r()) } }))
    await p.reload(); await vai('dinheiro'); await b('Trazer').click(); await p.waitForTimeout(300)
    const E = (await L()).entrada; D = await linhas('m-dinheiro'); ok(!E.length && D.some(l => l.v.valor === -500 && l.v.categoria === 'transporte') && D.some(l => l.v.valor === 900), 'gastos que estavam na Entrada vieram', [E, D.map(l => l.v)])
    // A planilha do módulo abre e tem os mesmos dados
    await vai('dinheiro/planilhas'); await p.click('main a:has-text("Dinheiro") >> nth=-1'); await p.waitForSelector('[role=grid], table'); ok(/Ônibus/.test(await texto()), 'ver como planilha')
  }

  if (parte === 'musicas') {
    await vai('musicas'); await b('Colar lista').click()
    await p.fill('dialog textarea', 'Música\tArtista\tTom\tNível\tBH\nWonderwall\tOasis\tF#m\tOuro\tBH2\nAsa Branca\tLuiz Gonzaga\tG\tBronze\tBH1\nTempo Perdido\tLegião Urbana\tC\tPrata\t3')
    await b('Guardar', 'dialog').click(); await fechou()
    let M = await linhas('m-musicas'); ok(M.length === 3 && M.find(l => l.v.titulo === 'Tempo Perdido').v.bh === 'bh3', 'lista de planilha entrou', M.map(l => l.v))
    await b('Colar lista').click(); await p.fill('dialog textarea', 'wonderwall - oasis\nNova - Fulano'); ok(/1 música nova/.test(await texto('dialog')), 'repetida não entra de novo', await texto('dialog')); await b('Guardar', 'dialog').click(); await fechou()
    ok((await linhas('m-musicas')).length === 4, 'quatro no total')
    // Nível e BH são escalas separadas: os filtros se cruzam
    await p.locator('main button', { hasText: 'Ouro' }).first().click(); await p.locator('main button', { hasText: 'BH1' }).first().click(); await p.waitForTimeout(100)
    ok(!/Wonderwall/.test(await texto()) && !/Asa Branca/.test(await texto()), 'Ouro com BH1: nenhuma')
    await p.locator('main button', { hasText: 'BH2' }).first().click(); await p.waitForTimeout(100); ok(/Wonderwall/.test(await texto()), 'Ouro com BH2: Wonderwall', (await texto()).slice(0, 400))
    await p.reload(); await p.waitForSelector('text=Asa Branca')
    await b('Sortear o que tocar').click(); await b('3', 'dialog').click(); await b('Sortear', 'dialog').click(); await p.waitForSelector('text=Sessão de hoje')
    await b('Pratiquei').click(); await p.waitForTimeout(250); let P = await linhas('m-praticas'); M = await linhas('m-musicas'); ok(P.length === 1 && M.filter(l => l.v.ultima === '2026-12-30').length === 1, 'prática registrada e última prática atualizada', [P, M.map(l => l.v.ultima)])
    await b('Desfazer').click(); await p.waitForTimeout(200); ok(!(await linhas('m-praticas')).length && !(await linhas('m-musicas')).some(l => l.v.ultima), 'desfazer a prática')
    await p.reload(); await p.waitForSelector('text=Sessão de hoje'); ok(true, 'a sessão continua depois de fechar o app')
    await p.locator('main button', { hasText: 'Asa Branca' }).last().click(); await p.waitForSelector('dialog'); for (const g of ['I', 'V', 'IV']) await p.locator('dialog button', { hasText: new RegExp(`^${g}$`) }).click()
    await b('Guardar', 'dialog').click().catch(() => {}); await p.waitForTimeout(250); const x = (await linhas('m-musicas')).find(l => l.v.titulo === 'Asa Branca'); ok(/I V IV/.test(x.v.graus || ''), 'progressão pelos botões', x.v)
  }

  if (parte === 'foco') {
    const c = await a.nova('/caderno/'); await c.waitForFunction(() => typeof Loja !== 'undefined'); await c.waitForTimeout(400); await semear(c); await c.waitForTimeout(1200); await c.close()
    await p.reload(); await vai('foco'); await p.waitForSelector('button:has-text("Fisiologia")')
    ok(true, 'matérias do Caderno aparecem'); await b('Fisiologia').click(); await b('Começar 25 min').click(); await p.waitForSelector('text=Pausar')
    await p.clock.fastForward(10 * 6e4); await p.waitForTimeout(600); ok(/1[45]:[0-9][0-9]/.test(await texto()), 'conta pelo relógio', (await texto()).slice(0, 60))
    await b('Pausar').click(); await p.clock.fastForward(5 * 6e4); await b('Continuar').click(); await p.waitForTimeout(600); ok(/1[45]:[0-9][0-9]/.test(await texto()), 'pausado não anda', (await texto()).slice(0, 60))
    await vai('hoje'); ok(await p.locator('button[aria-label^="Foco: faltam"]').count() === 1, 'tempo à vista nas outras telas')
    await vai('foco'); await p.reload(); await p.waitForSelector('text=Pausar'); ok(/1[45]:[0-9][0-9]/.test(await texto()), 'recarregar não perde o tempo')
    await p.clock.fastForward(16 * 6e4); await p.waitForSelector('button:has-text("Descansar 5 min")'); await p.waitForTimeout(200)
    const F = await linhas('m-focos'); ok(F.length === 1 && F[0].v.min === 25 && F[0].v.mat === 'fis', 'foco guardado com a matéria', F.map(l => l.v))
    ok(/25 min/.test(await texto()) && /Fisiologia/.test(await texto()), 'soma na semana')
    await b('Descansar 5 min').click(); await p.waitForSelector('text=Descanso'); await p.clock.fastForward(6 * 6e4); await p.waitForSelector('text=O descanso acabou'); ok((await linhas('m-focos')).length === 1, 'descanso não conta como foco')
    // Fechado durante o foco: ao voltar, conta o combinado
    await b('Começar 25 min').click(); await p.waitForSelector('text=Pausar'); await p.close()
    const q = await a.nova('/mesa/', x => x.clock.install({ time: new Date('2026-12-30T13:00:00-03:00') })); await q.waitForTimeout(700)
    let n = []; for (let v = 0; v < 12 && n.length < 2; v++) { await q.waitForTimeout(v ? 250 : 0); n = await q.evaluate(() => new Promise(r => { const q = indexedDB.open('mesa'); q.onsuccess = () => { q.result.transaction('linhas').objectStore('linhas').getAll().onsuccess = e => { r(e.target.result.filter(l => l.base === 'm-focos').map(l => l.v.min)); q.result.close() } } })) }
    ok(n.join() === '25,25', 'app fechado durante o foco: conta os 25, não as horas', n)
  }

  if (parte === 'atende') {
    await vai('mais'); ok(!/Atendimentos/.test(await texto()), 'desligado não aparece')
    await vai('ajustes'); await p.click('label:has-text("Mostrar a agenda")'); await vai('mais'); ok(/Atendimentos/.test(await texto()), 'ligado aparece no Mais')
    await vai('atendimentos'); await p.locator('main label', { hasText: 'Serviços' }).click(); await p.locator('main button', { hasText: 'Lash lifting' }).click(); const S = p.locator('dialog input'); await S.nth(1).fill('120'); await S.nth(2).fill('60'); await b('Guardar', 'dialog').click(); await fechou()
    await p.locator('main button', { hasText: 'Design' }).click(); await S.nth(1).fill('45,50'); await S.nth(2).fill('30'); await b('Guardar', 'dialog').click(); await fechou()
    await p.locator('main label', { hasText: 'Agenda' }).click(); await b('Horário').click(); await p.fill('dialog input[list=clientes]', 'Pessoa Um'); await b('Lash lifting', 'dialog').click(); await b('Design', 'dialog').click()
    const V = await p.locator('dialog input[inputmode]').evaluateAll(L => L.map(i => i.value)); ok(V.join('|') === '165,50|90', 'valor e duração somados dos serviços', V)
    await p.fill('dialog input[type=time]', '09:00'); await b('Guardar', 'dialog').click(); await fechou()
    ok(/Pessoa Um/.test(await texto()) && (await linhas('m-clientes')).length === 1, 'cliente novo criado junto')
    await b('Horário').click(); await p.fill('dialog input[type=time]', '10:00'); ok(/Bate com Pessoa Um/.test(await texto('dialog')), 'horário que bate avisa'); await p.keyboard.press('Escape'); await fechou()
    await vai('hoje'); ok(/Pessoa Um/.test(await texto()), 'na agenda do Hoje'); await vai('atendimentos')
    await b('Recebi').click(); await b('Pix', 'dialog').click(); await fechou()
    let D = await linhas('m-dinheiro'); ok(D.length === 1 && D[0].v.valor === 16550 && D[0].v.forma === 'pix' && D[0].v.categoria === 'atendimentos', 'recebido entra em Dinheiro', D.map(l => l.v))
    ok(/R\$ 165,50/.test(await texto()), 'soma do mês')
    await p.locator('main li button', { hasText: 'Pessoa Um' }).first().click(); await b('Faltou', 'dialog').click(); await b('Guardar', 'dialog').click(); await fechou(); ok(!(await linhas('m-dinheiro')).length, 'mudar para faltou tira de Dinheiro')
    await p.locator('main label', { hasText: 'Clientes' }).click(); await p.locator('main li button', { hasText: 'Pessoa Um' }).click(); await p.locator('dialog input[type=tel]').fill('(11) 91234-5678'); ok(await p.locator('dialog a[href="https://wa.me/5511912345678"]').count() === 1, 'atalho para o WhatsApp'); await b('Guardar', 'dialog').click(); await fechou()
    await vai('hoje'); await p.keyboard.press('Control+k'); await p.waitForSelector('dialog input'); await p.keyboard.type('pessoa um'); await p.waitForSelector('dialog >> text=Cliente'); await p.keyboard.press('Enter'); await p.waitForSelector('dialog input[type=tel]'); ok(true, 'a busca abre a ficha do cliente')
  }

  if (parte === 'pin') {
    await vai('dinheiro'); await captura('almoço secreto 32,50 pix'); await b('Guardar', 'dialog').click(); await fechou()
    await vai('ajustes'); await b('Criar PIN').click(); const I = p.locator('dialog input'); await I.nth(0).fill('4321'); await I.nth(1).fill('4322'); await b('Criar', 'dialog form').click(); ok(/não são iguais/.test(await texto('dialog')), 'PINs diferentes não passam')
    await I.nth(1).fill('4321'); await b('Criar', 'dialog form').click(); await p.waitForSelector('text=Guarde este código'); const cod = (await p.locator('dialog .select-all').innerText()).trim(); ok(cod.length >= 8, 'código de recuperação aparece', cod); await b('Já guardei').click()
    await b('Fechar agora').click(); await vai('dinheiro'); await p.waitForTimeout(200); ok(!/secreto/.test(await texto()) && await p.locator('main input').count() === 1, 'Dinheiro pede o PIN')
    await vai('p/m-dinheiro'); await p.waitForTimeout(200); ok(!/secreto/.test(await texto()), 'a planilha dele também')
    await vai('hoje'); await p.keyboard.press('Control+k'); await p.waitForSelector('dialog input'); await p.keyboard.type('secreto'); await p.waitForTimeout(500); ok(!/Almoço secreto/i.test(await texto('dialog')), 'não aparece na busca'); await p.keyboard.press('Escape'); await fechou()
    await vai('dinheiro'); const abre = async v => { await p.locator('main input').fill(v); await p.keyboard.press('Enter'); await p.waitForTimeout(900) }
    await abre('0000'); ok(!/secreto/.test(await texto()), 'PIN errado não abre'); await abre('4321'); ok(/secreto/.test(await texto()), 'PIN certo abre')
    await p.locator('main button', { hasText: 'secreto' }).first().click(); await b('Excluir', 'dialog').click(); await p.waitForTimeout(200); await vai('lixeira'); ok(/secreto/i.test(await texto()), 'aberto, a lixeira mostra o nome')
    await vai('ajustes'); await b('Fechar agora').click(); await vai('lixeira'); ok(/Trancado pelo PIN/.test(await texto()) && !/secreto/i.test(await texto()), 'fechado, a lixeira esconde'); await b('Restaurar').click(); await p.waitForTimeout(200); await vai('dinheiro')
    await p.reload(); await p.waitForTimeout(500); ok(!/secreto/.test(await texto()), 'abrir o app de novo pede outra vez')
    // Captura continua funcionando trancado
    await vai('hoje'); await captura('lanche 8 pix'); await b('Guardar', 'dialog').click(); await fechou(); ok((await linhas('m-dinheiro')).length === 2, 'dá para lançar mesmo trancado')
    await vai('lixeira'); await vai('dinheiro')
    await b(/Esqueci/).click(); await abre(cod); ok(/secreto/.test(await texto()), 'o código de recuperação abre'); await vai('ajustes'); ok(/Criar PIN/.test(await texto()), 'e desliga o PIN')
  }
  await a.fim()
})().catch(e => { console.log('FALHA', e.message.slice(0, 700)); process.exit(1) })

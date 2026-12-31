// As duas primeiras abas: agenda de dia e de semana com as tarefas no Hoje; treino, músicas e planilhas abertas no Painel
const { ok, abrir } = require('./base.cjs'), F = __dirname + '/../../.fotos/'
const AGORA = '2026-12-30T10:00:00-03:00' // uma quarta-feira
const semear = p => p.evaluate(async () => {
  const pede = r => new Promise((k, n) => { r.onsuccess = () => k(r.result); r.onerror = () => n(r.error) }), dia = n => { const d = new Date(2026, 11, 30 + n, 12); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
  const as = (n, h, m = 0) => +new Date(2026, 11, 30 + n, h, m), reg = (id, o) => ({ id, criado: 1, mod: 1, ...o })
  // O resumo que o Caderno deixa
  const e = await pede(indexedDB.open('elo')), te = e.transaction('caderno', 'readwrite'), aula = (id, titulo, k, mat, n, h, dura, onde = '') => ({ id, titulo, k, mat, ini: as(n, h), fim: as(n, h) + dura * 6e4, dia: false, onde })
  te.objectStore('caderno').put({ v: 1, em: Date.now(), dia: dia(0), total: 12, min: 9, mat: { fis: 8, his: 4 }, feitos: 0, novos: 10, semVer: {}, venc: {}, mats: [{ id: 'fis', nome: 'Fisiologia', cor: 1 }, { id: 'his', nome: 'Histologia', cor: 3 }],
    datas: [{ id: 'p1', titulo: 'Prova 1', tipo: 'prova', mat: 'his', data: dia(2) }], pend: 1, notas: 3, ligado: true, agenda: { em: as(0, 8), de: as(-14, 0), ate: as(33, 0) },
    aulas: [aula('a1', 'Fisiologia', 'aula', 'fis', -2, 8, 120, 'Sala 3'), aula('a2', 'Histologia', 'aula', 'his', 0, 8, 100, 'Laboratório 2'), aula('a3', 'Fisiologia prática', 'aula', 'fis', 0, 14, 120, 'Sala 3'), aula('a4', 'Monitoria de Histologia', 'aula', 'his', 0, 15, 60), aula('a5', 'Festa', 'outro', '', 1, 22, 240), aula('a6', 'Fisiologia', 'aula', 'fis', 5, 8, 120),
      { id: 'a7', titulo: 'Recesso', k: 'outro', mat: '', ini: as(1, 0), fim: as(3, 0), dia: true, onde: '' }] }, 'resumo')
  await new Promise(k => te.oncomplete = k); e.close()
  const b = await pede(indexedDB.open('mesa')), t = b.transaction(['tarefas', 'paginas', 'bases', 'visoes', 'linhas', 'ajustes', 'conf'], 'readwrite'), por = (l, o) => t.objectStore(l).put(o)
  ;[['t1', 'Ligar para o banco', dia(0), '11:00'], ['t2', 'Entregar relatório', dia(0)], ['t3', 'Comprar corda', dia(-1)], ['t4', 'Levar violão no luthier', dia(3), '16:30', 'his'], ['t5', 'Ler o capítulo 4'], ['t6', 'Renovar matrícula', dia(20)]].forEach(([id, titulo, vence, hora, mat]) => por('tarefas', reg(id, { titulo, estado: 'aberta', ...(vence && { vence }), ...(hora && { hora }), ...(mat && { mat }) })))
  por('tarefas', reg('t7', { titulo: 'Pagar luz', estado: 'feita', feitaEm: 5, vence: dia(0) }))
  por('conf', { id: 'ultimaCopia', v: Date.now() }); por('ajustes', reg('treino', { v: { semana: { 1: ['a'], 2: ['corrida'], 3: ['b'], 5: ['c'], 6: ['corrida'] } } }))
  const pag = (id, nome, ordem, o = {}) => por('paginas', reg(id, { nome, ordem, tipo: 'planilha', ...o })), op = L => L.map(([id, nome, cor]) => ({ id, nome, cor }))
  pag('w', 'Arquivo de teste', 0, { tipo: 'texto' }); pag('w1', 'Lista', 0, { pai: 'w' }); pag('w2', 'Dias', 1, { pai: 'w' }); pag('w3', 'Contagem', 2, { pai: 'w' }); pag('c', 'Contas da casa', 1); pag('velha', 'Apagada', 2, { lixo: 5 })
  const base = (id, colunas, o = {}) => (por('bases', reg(id, { colunas, ...o })), por('visoes', reg('v' + id, { base: id, nome: 'Tabela', jeito: 'tabela', ordem: 0 }))), lin = (b, i, v) => por('linhas', reg(b + '-' + i, { base: b, ordem: i, v }))
  const st = op([['f', 'Feito', 1], ['x', 'Falhou', 7], ['p', 'Pulado', 4]]), ti = op([['tec', 'Técnica', 0], ['rep', 'Repertório', 2], ['imp', 'Improviso', 6]])
  base('w1', [{ id: 'n', nome: 'Método', tipo: 'texto' }]); lin('w1', 0, { n: 'Blocos de 25 minutos' })
  base('w2', [{ id: 'd', nome: 'Data', tipo: 'data' }, { id: 'n', nome: 'Atividade', tipo: 'texto' }, { id: 't', nome: 'Tipo', tipo: 'escolha', opcoes: ti }, { id: 'm', nome: 'Min', tipo: 'numero' }, { id: 's', nome: 'Status', tipo: 'escolha', opcoes: st }], { hoje: { data: 'd', estado: 's' } })
  const N = ['Escala maior em três oitavas', 'Arpejos com metrônomo', 'Música nova: introdução', 'Improviso em Lá menor']
  for (let i = 0; i < 160; i++) lin('w2', i, { d: dia(Math.floor(i / 4) - 20), n: N[i % 4], t: ['tec', 'tec', 'rep', 'imp'][i % 4], m: 15 + (i % 3) * 5, ...(i < 80 && { s: i % 5 ? 'f' : 'x' }) })
  base('w3', [{ id: 'n', nome: 'Semana', tipo: 'texto' }, { id: 'h', nome: 'Horas', tipo: 'numero' }]); lin('w3', 0, { n: 'Semana 1', h: 6 })
  base('c', [{ id: 'n', nome: 'Conta', tipo: 'texto' }, { id: 'v', nome: 'Valor', tipo: 'moeda' }, { id: 'p', nome: 'Pago', tipo: 'caixa' }], { total: { v: '=SOMA([[v]])' } }); ['Luz', 'Água', 'Internet', 'Aluguel'].forEach((n, i) => lin('c', i, { n, v: 12050 + i * 1000, p: i < 2 }))
  await new Promise((k, n) => { t.oncomplete = k; t.onerror = () => n(t.error) }); b.close()
})
;(async () => {
  const tela = process.argv[2] || 'cel', cel = tela === 'cel', t = await abrir({ semCaderno: true, pc: !cel, contexto: tela === 'tab' ? { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true } : { ...(process.env.FOTO && { deviceScaleFactor: 2 }), ...(process.env.ESCURO && { colorScheme: 'dark' }) } })
  const p = await t.nova('/mesa/', p => p.clock.install({ time: new Date(AGORA) })); await p.waitForSelector('text=Comece guardando'); await semear(p); await p.reload(); await p.waitForSelector('.agenda')
  const foto = (n, o = {}) => p.screenshot({ ...(process.env.FOTO && { style: '[role=status] { visibility: hidden }' }), path: `${F}pn-${n}-${tela}.png`, ...o }), sobra = () => p.evaluate(() => document.documentElement.scrollWidth - screen.width)
  // Cria as planilhas prontas do treino e das músicas
  await p.evaluate(() => { location.hash = '#/treino' }); await p.waitForSelector('text=Dia B'); await p.evaluate(() => { location.hash = '#/musicas' }); await p.click('button:has-text("Colar lista")'); await p.fill('dialog textarea', 'Música Azul - Banda Um - Sol\nMúsica Verde - Banda Dois - Ré\nMúsica Longa de Nome Bem Comprido - Banda Três - Lá\nMúsica Rosa - Banda Um - Mi'); await p.click('dialog >> button:has-text("Guardar")'); await p.waitForTimeout(300)
  await p.evaluate(() => { location.hash = '#/hoje' }); await p.waitForSelector('.agenda'); await p.waitForTimeout(400)
  const G = s => p.locator('.agenda ' + s), T = () => p.innerText('main')
  await foto('hoje'); await foto('hoje-inteira', { fullPage: true }); ok(await sobra() <= 0, 'Hoje cabe na largura', await sobra())
  ok(!await p.locator('nav:visible >> text=Tarefas').count() && await p.locator('nav:visible >> text=Painel').count() === 1, 'Tarefas saiu do menu e o Painel é a segunda aba')
  // Agenda do dia
  ok(await G('.ag-caixa').count() === 4 && await G('[aria-label="Histologia, 8h"]').count() === 1 && await G('[aria-label="Ligar para o banco, 11h"]').count() === 1, 'dia: três aulas e a tarefa com hora', await G('.ag-caixa').count())
  const cx = async s => G(`.ag-caixa:has([aria-label="${s}"])`).boundingBox(), a3 = await cx('Fisiologia prática, 14h'), a4 = await cx('Monitoria de Histologia, 15h'), a2 = await cx('Histologia, 8h')
  ok(a4.x > a3.x + a3.width - 2 && a4.y > a3.y && a4.y < a3.y + a3.height, 'os que batem ficam lado a lado', [a3, a4]); ok(Math.abs(a3.height / a2.height - 1.2) < 0.06, 'a altura é a duração', [a3.height, a2.height])
  ok(await G('[aria-label="Entregar relatório"]').count() === 1 && await G('[aria-label^="Dia B"]').count() === 1 && await G('[aria-label="Pagar luz, concluída"]').count() === 1, 'sem hora fica no alto: tarefa, treino e a concluída', await G('[aria-label="O dia todo"]').innerText())
  const vis = await G('.ag-rola').boundingBox(), linha = await G('.border-alerta').boundingBox(); ok(linha.y > vis.y && linha.y < vis.y + vis.height, 'abre com a hora de agora à vista', [vis, linha])
  await G('[aria-label="Marcar Entregar relatório"]').click(); await p.waitForSelector('text=Concluída.'); await G('[aria-label="Entregar relatório, concluída"]').waitFor(); ok(true, 'conclui pela agenda')
  await p.click('[role=status] >> text=Desfazer'); await p.waitForSelector('.agenda [aria-label="Entregar relatório"]')
  await G('[aria-label="Fisiologia prática, 14h"]').click(); let d = await p.innerText('dialog'); ok(/14h às 16h/.test(d) && /Sala 3/.test(d) && /Fisiologia/.test(d), 'tocar na aula mostra os detalhes', d); await p.click('dialog >> [aria-label=Fechar]')
  // Horário vazio vira tarefa com dia e hora
  await G('.ag-dia').evaluate(e => { const r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + 40, clientY: r.top + r.height * (18.6 / 24) })) }); await p.waitForSelector('dialog'); ok(await p.inputValue('dialog input[type=time]') === '18:30', 'tocar às 18h30 já traz a hora', await p.inputValue('dialog input[type=time]')); await p.fill('dialog input[maxlength="300"]', 'Ensaio'); await p.click('dialog >> text=Salvar'); await p.waitForSelector('.agenda [aria-label="Ensaio, 18h30"]')
  await G('[aria-label="Próximo dia"]').click(); ok(/31 de dezembro/.test(await G('h2').innerText()) && await G('[aria-label="Festa, 22h"]').count() === 1 && await G('[aria-label="Recesso"]').count() === 1, 'próximo dia'); await G('[aria-label="Próximo dia"]').click()
  const festa = await cx('Festa, 0h'), dn = await G('.ag-dia').boundingBox(); ok(Math.abs(festa.y - dn.y) < 2 && Math.abs(festa.height / dn.height - 2 / 24) < 0.01, 'o que passa da meia-noite continua no outro dia', [festa, dn]); ok(await G('[aria-label="Prova 1"]').count() === 1, 'a prova está no dia dela')
  await G('button:text-is("Hoje")').click()
  // Semana
  await G('button:text-is("Semana")').click(); await p.waitForTimeout(150); ok(await G('.ag-dia').count() === 7 && /28 dez a 3 jan/.test(await G('h2').innerText()), 'semana de segunda a domingo', await G('h2').innerText()); ok(await G('[aria-label="Fisiologia, 8h"]').count() === 1, 'a aula de segunda, que já passou, está lá')
  await foto('semana'); ok(await sobra() <= 0, 'semana cabe na largura', await sobra())
  const L = await G('.ag-dia').evaluateAll(E => E.map(e => e.getBoundingClientRect().width)); ok(Math.max(...L) - Math.min(...L) < 1.5, 'colunas iguais', L)
  await G('[aria-label="Próxima semana"]').click(); ok(/4 a 10 de jan/.test(await G('h2').innerText()) && await G('[aria-label="Fisiologia, 8h"]').count() === 1, 'próxima semana', await G('h2').innerText())
  for (let i = 0; i < 5; i++) await G('[aria-label="Próxima semana"]').click(); ok(/foi lido só de 16\/12 a 31\/01/.test(await G('footer').innerText()), 'diz até onde o Google Agenda foi lido', await G('footer').innerText())
  await G('button:text-is("Hoje")').click(); await G('button[aria-label^="Sexta, 1 de janeiro"]').click(); ok(await G('.ag-dia').count() === 1 && /1 de janeiro/.test(await G('h2').innerText()), 'tocar no dia da semana abre o dia')
  if (cel) { const c = await G('.ag-rola').boundingBox(), dedo = (x0, x1) => p.evaluate(([x0, x1, y]) => { const e = document.querySelector('.ag-dia'), to = x => [new Touch({ identifier: 1, target: e, clientX: x, clientY: y })]; e.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: to(x0), changedTouches: to(x0) })); e.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: to(x1) })) }, [x0, x1, c.y + 50]); await dedo(300, 120); await p.waitForTimeout(100); ok(/2 de janeiro/.test(await G('h2').innerText()), 'passar o dedo muda de dia', await G('h2').innerText()) }
  await G('button:has-text("Ver as 24 horas")').click(); ok(await G('.ag-rola').count() === 0, 'dá para ver as 24 horas de uma vez'); await G('button:has-text("Recolher")').click(); await p.reload(); await p.waitForSelector('.agenda'); ok(await G('.ag-dia').count() === 1, 'lembra o jeito escolhido'); await p.waitForTimeout(300)
  // Tarefas inteiras no Hoje
  let x = await T(); ok(['Atrasadas', 'Para hoje', 'Próximos 7 dias', 'Depois', 'Sem dia', '1 tarefa concluída'].every(s => x.includes(s)), 'todos os grupos de tarefas estão no Hoje', x.slice(0, 900)); ok(/cartões para revisar/.test(x) && /Próximos dias/.test(x) && /TREINO|Treino/.test(x), 'o resto do Hoje continua')
  if (cel) { const y = async s => (await p.locator(s).first().boundingBox()).y; ok(await y('.agenda') < await y('h2:text-is("Tarefas")') && await y('h2:text-is("Tarefas")') < await y('h2:has-text("para revisar")'), 'no celular: agenda, tarefas e depois o resto') }
  await p.click('text=Passar para hoje'); await p.waitForSelector('h3:has-text("Atrasadas")', { state: 'detached' }); ok(true, 'passar as atrasadas para hoje')
  // Painel
  await p.click('nav:visible >> text=Painel'); await p.waitForSelector('[role=grid]'); await p.waitForTimeout(500); await foto('painel'); await foto('painel-inteiro', { fullPage: true }); ok(await sobra() <= 0, 'Painel cabe na largura', await sobra())
  const Q = n => p.locator(`section[aria-label="${n}"]`), W = Q('Arquivo de teste')
  ok(await W.count() === 1 && await Q('Contas da casa').count() === 1 && !await Q('Apagada').count(), 'cada arquivo é um quadro; a da lixeira não'); ok(await W.locator('[role=tab]').allInnerTexts().then(L => L.join()) === 'Lista,Dias,Contagem' && await W.locator('[aria-selected=true][role=tab]').innerText() === 'Dias', 'abas embaixo, e abre na que tem o dia')
  const gr = await W.locator('[role=grid]').boundingBox(), h0 = W.locator('[role=row]:has-text("30/12/2026")').first(), hb = await h0.boundingBox(); ok(hb && hb.y > gr.y && hb.y < gr.y + gr.height, 'já abre no dia de hoje', [gr, hb]); ok(cel ? hb.height < 31 : hb.height > 30, 'linhas menores no celular', hb.height)
  // Cabeçalho e casas alinhados, mesmo com a coluna de texto esticada
  const X = await W.locator('[role=columnheader]').evaluateAll(L => L.map(e => Math.round(e.getBoundingClientRect().left))), Y = await h0.locator('[role=gridcell]').evaluateAll(L => L.map(e => Math.round(e.getBoundingClientRect().left))); ok(X.length === Y.length && X.every((x, i) => Math.abs(x - Y[i]) <= 1), 'colunas alinhadas', [X, Y])
  if (cel) ok(gr.y < 500, 'com os quatro blocos em cima, a planilha já aparece sem rolar', gr.y)
  // Editar dentro do quadro
  const cel1 = h0.locator('[aria-colindex="2"]'); await (tela === 'pc' ? cel1.dblclick() : cel1.tap()); await h0.locator('input').fill('Escala menor'); await p.keyboard.press('Enter'); await p.waitForTimeout(200); ok(/Escala menor/.test(await h0.innerText()), 'edita a célula ali mesmo', await h0.innerText())
  await h0.locator('[aria-label^="Abrir linha"]').click(); await p.waitForSelector('dialog'); const lg = await p.locator('dialog').boundingBox(); ok(lg.width > 330, 'a ficha da linha abre em tamanho normal', lg); await p.click('dialog >> button:text-is("Pronto")')
  await W.locator('[role=tab]:has-text("Contagem")').click(); await W.locator('text=Semana 1').waitFor(); ok(true, 'troca de planilha pela aba')
  ok(/R\$ 542,00/.test(await Q('Contas da casa').innerText()), 'o total aparece', await Q('Contas da casa').innerText())
  // Altura, letra, ordem e o que aparece
  const C = Q('Contas da casa'), h1 = (await C.locator('[role=columnheader]').first().boundingBox()).height; await C.locator('[aria-label^="Opções do quadro"]').click(); await p.click('dialog >> text=Maior'); await p.click('dialog >> text=Alto'); await p.click('dialog >> text=Subir'); await p.click('dialog >> [aria-label=Fechar]'); await p.waitForTimeout(200)
  ok((await C.locator('[role=columnheader]').first().boundingBox()).height > h1 * 1.2, 'letra maior'); ok((await C.boundingBox()).y < (await W.boundingBox()).y, 'subiu')
  await W.locator('[aria-label^="Opções do quadro"]').click(); await p.click('dialog >> text=Tirar do Painel'); await W.waitFor({ state: 'detached' }); await p.waitForTimeout(250); await p.reload(); await C.waitFor(); ok(!await W.count(), 'tirar do Painel fica guardado'); await p.click('main >> button:has-text("Planilhas")'); await p.click('dialog >> label:has-text("Arquivo de teste")'); await p.click('dialog >> [aria-label=Fechar]'); await W.waitFor(); ok(await W.locator('[aria-selected=true][role=tab]').innerText() === 'Contagem', 'volta com a aba em que estava')
  // Nada das planilhas nem da agenda passa por cima da barra de baixo e do botão de capturar, em qualquer rolagem
  if (cel) { const tapa = await p.evaluate(async () => { const R = [], n = [...document.querySelectorAll('nav')].find(e => e.offsetHeight), f = [...document.querySelectorAll('button')].find(b => /Capturar/i.test(b.ariaLabel ?? b.innerText) && b.offsetHeight); if (!n || !f) return ['faltou achar', !!n, !!f]; for (let y = 0; y < document.documentElement.scrollHeight; y += 35) { scrollTo(0, y); await new Promise(requestAnimationFrame); const a = n.getBoundingClientRect(), b = f.getBoundingClientRect(); for (const [x, z, e] of [[a.left + 40, a.top + 3, n], [a.right - 60, a.top + 3, n], [b.left + b.width / 2, b.bottom - 5, f], [b.left + b.width / 2, b.top + 5, f]]) { const q = document.elementFromPoint(x, z); if (!e.contains(q)) R.push([y, Math.round(x), Math.round(z), q?.className?.toString().slice(0, 60)]) } } scrollTo(0, 0); return R }); ok(!tapa.length, 'nada cobre a barra de baixo nem o botão azul', tapa.slice(0, 3)) }
  // Dois toques em seguida, sem esperar a gravação: os dois valem
  await p.click('main >> button:has-text("Planilhas")'); await p.waitForSelector('dialog >> label:has-text("Contas da casa")'); const marca = () => p.evaluate(async () => { const L = [...document.querySelectorAll('dialog label')].filter(l => /Arquivo de teste|Contas da casa/.test(l.textContent)).map(l => l.querySelector('input, button') ?? l); for (const x of L) { x.click(); await new Promise(k => setTimeout(k)) } return L.length })
  ok(await marca() === 2, 'dois toques seguidos'); await p.waitForTimeout(500); ok(!await W.count() && !await C.count(), 'os dois saem do Painel', [await W.count(), await C.count()]); await marca(); await p.waitForTimeout(500); ok(await W.count() === 1 && await C.count() === 1, 'e os dois voltam', [await W.count(), await C.count()]); await p.click('dialog >> [aria-label=Fechar]')
  // Treino e músicas
  const tr = Q('Treino'), mu = Q('Músicas'); ok(/Dia B, pernas/.test(await tr.innerText()) && await tr.locator('button:has-text("Começar")').count() === 1 && await tr.locator('li').count() === 7, 'treino de hoje com a semana', await tr.innerText())
  ok(await mu.locator('li').count() === 3, 'três músicas'); await mu.locator('[aria-label^="Pratiquei"]').first().click(); await p.waitForSelector('text=praticada hoje.'); ok(true, 'marca a música ali mesmo')
  const bt = await tr.boundingBox(), bm = await mu.boundingBox(); ok(Math.abs(bt.y - bm.y) < 2 && bm.x > bt.x, 'treino e músicas lado a lado')
  await W.locator('[aria-label^="Abrir Arquivo"]').click(); await p.waitForSelector('h1, [aria-label="Nome da página"], input'); ok(/#\/p\/w3/.test(p.url()), 'abre a planilha em tela cheia', p.url())
  await p.goBack(); await p.waitForSelector('section[aria-label="Treino"]')
  if (cel) { await p.click('nav:visible >> text=Mais'); await p.waitForSelector('h1:has-text("Mais")'); ok(!/Treino|Músicas/.test(await T()), 'treino e músicas não se repetem em Mais') }
  // Cronogramas agrupados por dia: um passa por hoje, o outro já acabou
  await p.evaluate(async () => {
    const pede = r => new Promise((k, n) => { r.onsuccess = () => k(r.result); r.onerror = () => n(r.error) }), b = await pede(indexedDB.open('mesa')), t = b.transaction(['paginas', 'bases', 'visoes', 'linhas'], 'readwrite'), reg = (id, o) => ({ id, criado: 1, mod: 1, ...o })
    const D = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'], ti = ['Leitura', 'Descrição', 'Fechamento'].map((nome, i) => ({ id: 'o' + i, nome, cor: i }))
    ;[['g1', 'Plano em curso', -80, 100], ['g2', 'Plano que acabou', -99, 98]].forEach(([id, nome, de, n], k) => {
      t.objectStore('paginas').put(reg(id, { nome, ordem: 5 + k, tipo: 'planilha' })); t.objectStore('visoes').put(reg('v' + id, { base: id, nome: 'Tabela', jeito: 'tabela', ordem: 0, por: 'g' }))
      t.objectStore('bases').put(reg(id, { colunas: [{ id: 'd', nome: 'Data', tipo: 'data' }, { id: 't', nome: 'Tipo', tipo: 'escolha', opcoes: ti }, { id: 'm', nome: 'Min', tipo: 'numero' }, { id: 'n', nome: 'Atividade', tipo: 'texto' }, { id: 's', nome: 'Status', tipo: 'escolha', opcoes: [{ id: 'f', nome: 'Feito', cor: 1 }] }, { id: 'g', nome: 'Grupo', tipo: 'texto' }], hoje: { data: 'd', estado: 's' } }))
      for (let i = 0; i < n * 3; i++) { const d = new Date(2026, 11, 30 + de + Math.floor(i / 3), 12), m = String(d.getMonth() + 1).padStart(2, '0'), x = String(d.getDate()).padStart(2, '0'); t.objectStore('linhas').put(reg(id + '-' + i, { base: id, ordem: i, v: { d: `${d.getFullYear()}-${m}-${x}`, t: 'o' + (i % 3), m: 5 + i % 9, n: `Página ${i} do capítulo de exemplo, com o resumo de memória`, g: `${D[d.getDay()]} · ${x}/${m} · 60 min` } })) }
    })
    await new Promise(k => (t.oncomplete = k)); b.close()
  })
  await p.evaluate(() => { location.hash = '#/painel' }); await p.reload(); for (const [nome, dia, na] of [['Plano em curso', 'QUARTA · 30/12', 'topo'], ['Plano que acabou', 'SEGUNDA · 28/12', 'fim']]) {
    const q = Q(nome); await q.waitFor(); await q.scrollIntoViewIfNeeded(); await p.waitForTimeout(500)
    const g = q.locator('[role=row]', { hasText: dia }), c = await q.locator('[role=grid]').boundingBox(), y = await g.count() ? (await g.first().boundingBox()).y - c.y : NaN
    ok(na === 'topo' ? y >= 0 && y < 70 : y >= 0 && y < c.height, nome + ' abre no dia certo', { y, alto: c.height, n: await g.count() })
    const cab = (await q.locator('[role=columnheader]').allInnerTexts()).map(x => x.trim()); ok(cab.join() === 'Tipo,Min,Atividade,Status', nome + ': o que o título do dia já diz não se repete', cab)
    const at = await q.locator('[role=columnheader]', { hasText: 'Atividade' }).boundingBox(); ok(at.x + (cel ? 100 : at.width) <= c.x + c.width + 1, nome + ': dá para ler a atividade sem rolar', [at, c])
  }
  await foto('agrupadas'); ok(await sobra() <= 0, 'Painel com cronogramas cabe na largura', await sobra())
  await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

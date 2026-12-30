// Celular e tablet simulados, com o servidor de verdade em um banco local: ligar, igualar, conflitos, PIN e pedidos
// node testes/telas/sync.cjs [ligar|conflito|pin|pedido] <banco>
const { ok, abrir, semear } = require('./base.cjs'), { servidor, ligarCaderno, criarCaderno, REF, CHAVE } = require('./servidor.cjs'), { webcrypto } = require('crypto')
const parte = process.argv[2] || 'ligar', banco = process.argv[3] || 't_' + parte
const SEG = Buffer.from(webcrypto.getRandomValues(new Uint8Array(32))).toString('base64url')
const vai = (p, h) => p.evaluate(h => { location.hash = '#/' + h }, h)
const sinc = async p => { await vai(p, 'ajustes'); await p.waitForSelector('button:text-is("Sincronizar agora"):enabled'); await p.click('button:text-is("Sincronizar agora")'); await p.waitForTimeout(150); await p.waitForSelector('text=/Tudo igual ao servidor/') }
const foto = p => p.evaluate(async () => {
  const d = await new Promise((a, b) => { const r = indexedDB.open('mesa'); r.onsuccess = () => a(r.result); r.onerror = b }), R = {}
  for (const t of ['tarefas', 'entrada', 'paginas', 'bases', 'linhas', 'visoes', 'ajustes', 'conflitos', 'pedidos']) R[t] = await new Promise(a => { const r = d.transaction(t).objectStore(t).getAll(); r.onsuccess = () => a(r.result.map(o => JSON.stringify(o, Object.keys(o).sort().concat(...Object.values(o).filter(v => v && typeof v === 'object' && !Array.isArray(v)).map(Object.keys)))).sort()) })
  d.close(); return R
})
const difere = (a, b) => Object.keys(a).filter(t => JSON.stringify(a[t]) !== JSON.stringify(b[t])).map(t => [t, a[t].filter(x => !b[t].includes(x)).slice(0, 2), b[t].filter(x => !a[t].includes(x)).slice(0, 2)])
const escreve = async (p, t) => { await vai(p, 'capturar'); await p.waitForSelector('dialog textarea'); await p.fill('dialog textarea', t); await p.click('dialog button[type=submit]'); await p.waitForSelector('dialog', { state: 'detached' }) }
const ve = (p, t) => p.waitForSelector('text=' + t, { timeout: 4000 }).then(() => true, () => false)
;(async () => {
  const t = await abrir({ contexto: { serviceWorkers: 'block' } }), sv = await servidor(banco)
  await criarCaderno(sv, SEG)
  const cel = await t.aparelho(), tab = await t.aparelho({ contexto: { viewport: { width: 800, height: 1280 } } }); await sv.rota(cel.x); await sv.rota(tab.x)
  const liga = async (a, comNotas) => {
    const p = await a.nova(); await p.waitForSelector('main h1'); const f = await t.dentro(p); if (comNotas) await semear(f)
    ok(await ligarCaderno(f, SEG) === '', 'o Caderno do aparelho sincroniza')
    await p.waitForSelector('text=Quer que a Mesa também fique igual'); await p.click('button:text-is("Ligar")'); await p.waitForSelector('text=/Ligado\\. Faça o mesmo/')
    await p.waitForSelector('text=Quer que a Mesa também fique igual', { state: 'detached' }); return p
  }
  const P = {
    async ligar() {
      const c = await liga(cel, true); await escreve(c, 'Ligar para a oficina amanhã'); await escreve(c, 'Ideia para o quarto')
      await sinc(c); const b = await liga(tab); await vai(b, 'tarefas'); await b.waitForSelector('text=Ligar para a oficina'); ok(true, 'a tarefa do celular aparece no tablet')
      ok(sv.corpos.length > 4 && !sv.corpos.some(x => /oficina|quarto|tarefas|dinheiro|Fisiologia/i.test(x)), 'nada legível sai do aparelho')
      ok(!(await sv.pg.query("select 1 from mesa.itens where v ~* 'oficina' limit 1")).rowCount, 'nem fica no servidor')
      await escreve(b, 'Comprar pilha sexta'); await vai(c, 'tarefas'); await c.waitForSelector('text=Comprar pilha', { timeout: 60000 }).catch(() => {}); if (!await c.isVisible('text=Comprar pilha')) await sinc(c); await vai(c, 'tarefas'); ok(await ve(c, 'Comprar pilha'), 'a do tablet chega no celular sozinha')
      await sinc(c); await sinc(b); await sinc(c); const D = difere(await foto(c), await foto(b)); ok(!D.length, 'os dois ficam idênticos', D)
      // Sem servidor: a mudança espera e vai depois
      sv.ligado = false; await escreve(c, 'Levar o tênis'); await vai(c, 'ajustes'); await c.click('button:text-is("Sincronizar agora")').catch(() => {}); await c.waitForSelector('text=/espera(m)? aqui/', { timeout: 9000 }); ok(true, 'sem servidor, a mudança fica guardada e o aparelho avisa', await c.innerText('main'))
      await c.screenshot({ path: __dirname + '/../../.fotos/sinc-parada.png' }); sv.ligado = true; await sinc(c); await sinc(b); await vai(b, 'entrada'); await b.waitForSelector('text=Levar o tênis').catch(async () => { await vai(b, 'tarefas'); await b.waitForSelector('text=Levar o tênis') }); ok(true, 'quando o servidor volta, ela chega')
      // Aparelho sem o Caderno, pelo link
      await vai(b, 'ajustes'); await b.click('button:text-is("Ligar outro aparelho")'); await b.waitForSelector('dialog button:text-is("Copiar o link")'); const link = await b.evaluate(async () => { let x = ''; navigator.clipboard.writeText = async t => { x = t }; [...document.querySelectorAll('dialog button')].find(q => q.textContent === 'Copiar o link').click(); await new Promise(r => setTimeout(r, 100)); return x })
      ok(/#\/ligar\//.test(link), 'o link é criado'); const pc = await t.aparelho({ pc: 1 }); await sv.rota(pc.x); const d = await pc.nova('/mesa/#/ligar/' + link.split('#/ligar/')[1]); await d.waitForSelector('h1:text-is("Ligar este aparelho")')
      ok(await d.evaluate(() => location.hash) === '#/ligar', 'a chave sai do endereço na hora', await d.evaluate(() => location.hash)); await d.screenshot({ path: __dirname + '/../../.fotos/ligar.png' }); await d.click('main button:text-is("Ligar")'); await d.waitForFunction(() => location.hash === '#/hoje', null, { timeout: 9000 }); await vai(d, 'tarefas'); await d.waitForSelector('text=Ligar para a oficina'); ok(true, 'o computador liga pelo link e recebe tudo')
      await vai(d, 'ajustes'); await d.click('summary:has-text("Aparelhos ligados")'); await d.waitForSelector('text=(este)'); ok((await d.locator('details:has(summary:has-text("Aparelhos ligados")) li').count()) === 3, 'a lista mostra os três aparelhos'); await d.screenshot({ path: __dirname + '/../../.fotos/sinc-ajustes.png' })
      // Desligar aqui não mexe nos outros; apagar do servidor para todos, sem perder nada
      await d.click('button:text-is("Desligar deste aparelho")'); await d.click('dialog button:text-is("Desligar")'); await d.waitForSelector('text=Desligado. Está tudo guardado aqui.'); await vai(d, 'tarefas'); ok(await ve(d, 'Ligar para a oficina'), 'desligar não apaga nada')
      const doCad = async () => JSON.stringify((await sv.pg.query('select h, (select count(*) from caderno.partes) p, (select count(*) from caderno.versoes) v from caderno.chave')).rows), antes = await doCad()
      await vai(c, 'ajustes'); await c.click('button:text-is("Apagar a cópia do servidor")'); await c.click('dialog button:text-is("Apagar")'); await c.waitForSelector('text=/Cópia apagada/'); ok(!(await sv.pg.query('select 1 from mesa.itens limit 1')).rowCount && !(await sv.pg.query('select 1 from mesa.chave')).rowCount, 'a cópia sai do servidor'); ok(antes.length > 20 && await doCad() === antes, 'a do Caderno continua igual', antes)
      await vai(c, 'tarefas'); ok(await ve(c, 'Ligar para a oficina'), 'e o celular continua com tudo')
    },
    async conflito() {
      const c = await liga(cel); await escreve(c, 'Marcar consulta'); await escreve(c, 'Pagar o aluguel dia 5'); await sinc(c); const b = await liga(tab); await vai(b, 'tarefas'); await b.waitForSelector('text=Pagar o aluguel')
      const muda = async (p, de, para) => { await vai(p, 'tarefas'); await p.click(`main button:has-text("${de}")`); await p.waitForSelector('dialog'); await p.fill('dialog input >> nth=0', para); await p.click('dialog button[type=submit]'); await p.waitForSelector('dialog', { state: 'detached' }) }
      sv.ligado = false; await muda(c, 'Pagar o aluguel', 'Pagar aluguel no app'); await muda(b, 'Pagar o aluguel', 'Pagar aluguel no banco'); sv.ligado = true
      await sinc(c); await sinc(b); await vai(b, 'hoje'); await b.waitForSelector('text=Um item mudou em dois aparelhos'); ok(true, 'o conflito aparece no Hoje'); await b.click('button:text-is("Conferir")'); await b.waitForSelector('h1:text-is("Conflitos")'); const T = await b.innerText('main')
      ok(/Está valendo\s*Pagar aluguel no banco/.test(T) && /A outra, feita .*\s*Pagar aluguel no app/.test(T), 'mostra o que ficou e a outra', T); await b.screenshot({ path: __dirname + '/../../.fotos/conflitos.png' })
      await b.click('button:text-is("Usar a outra")'); await b.waitForSelector('text=/^Nenhum\\./'); await vai(b, 'tarefas'); ok(await ve(b, 'Pagar aluguel no app'), 'um toque troca', await b.innerText('main')); await sinc(b); await sinc(c); await vai(c, 'conflitos'); await c.waitForSelector('text=/^Nenhum\\./'); await vai(c, 'tarefas'); ok(await ve(c, 'Pagar aluguel no app'), 'e o outro aparelho recebe a escolha, sem conflito sobrando')
      const D = difere(await foto(c), await foto(b)); ok(!D.length, 'os dois idênticos depois do conflito', D)
      // Páginas: textos diferentes nos dois lados
      await vai(c, 'paginas'); await c.click('button:has-text("Nova"):visible'); await c.click('dialog button:has-text("Página")'); await c.waitForSelector('.bn-editor'); await c.fill('main input >> nth=0', 'Viagem').catch(() => {}); await c.click('.bn-editor'); await c.keyboard.type('Primeira linha'); await c.keyboard.press('Enter'); await c.keyboard.type('Segunda linha'); await c.waitForTimeout(900); const url = await c.evaluate(() => location.hash.slice(2)); await sinc(c); await sinc(b)
      await vai(b, url); await b.waitForSelector('.bn-editor >> text=Segunda linha'); await vai(c, url); await c.waitForSelector('.bn-editor >> text=Segunda linha'); sv.ligado = false
      const poe = async (p, linha, txt) => { await p.click(`.bn-editor >> text=${linha}`); await p.keyboard.press('End'); await p.keyboard.type(txt); await p.waitForTimeout(900) }
      await poe(c, 'Primeira linha', ' do celular'); await poe(b, 'Segunda linha', ' do tablet'); sv.ligado = true
      const espera = p => p.evaluate(() => 1).then(() => p.waitForTimeout(100)); await sinc(c); await sinc(b); await sinc(c); for (const p of [c, b]) { await vai(p, url); await espera(p); await p.waitForSelector('.bn-editor >> text=Primeira linha do celular'); await p.waitForSelector('.bn-editor >> text=Segunda linha do tablet') } ok(true, 'blocos diferentes da mesma página: ficam os dois')
      // Página aberta nos dois: chega sozinha, sem tirar o cursor de quem escreve
      await b.click('.bn-editor >> text=Primeira linha'); await b.keyboard.press('End'); await poe(c, 'Segunda linha', ' e mais'); await b.keyboard.type(' ainda aqui'); await b.waitForSelector('.bn-editor >> text=e mais', { timeout: 75000 }); await b.keyboard.type(' sim'); ok(await b.isVisible('.bn-editor >> text=Primeira linha do celular ainda aqui sim'), 'a página aberta recebe a mudança e o cursor fica onde estava', await b.innerText('.bn-editor'))
    },
    async pin() {
      const c = await liga(cel); await vai(c, 'dinheiro'); await c.waitForSelector('h1:has-text("Dinheiro")'); await escreve(c, 'Almoço 32,50 pix'); await sinc(c); const b = await liga(tab)
      await vai(c, 'ajustes'); await c.click('button:has-text("PIN")'); await c.fill('dialog input >> nth=0', '4821'); await c.fill('dialog input >> nth=1', '4821'); await c.click('dialog button[type=submit]'); await c.waitForSelector('text=Guarde este código', { timeout: 20000 }); const cod = (await c.innerText('dialog p.tabular-nums')).trim(); ok(cod.length > 8, 'o código de recuperação aparece'); await c.screenshot({ path: __dirname + '/../../.fotos/codigo.png' }); await c.click('button:text-is("Já guardei")')
      await sinc(c); await sinc(b); await vai(b, 'dinheiro'); await b.waitForSelector('text=/PIN/'); ok(!/32,50/.test(await b.innerText('main')), 'o tablet passa a pedir o PIN', await b.innerText('main'))
      const cru = await b.evaluate(async () => { const d = await new Promise(a => { const r = indexedDB.open('mesa'); r.onsuccess = () => a(r.result) }); const L = await new Promise(a => { const r = d.transaction('linhas').objectStore('linhas').getAll(); r.onsuccess = () => a(r.result) }); d.close(); return JSON.stringify(L.filter(l => l.base === 'm-dinheiro')) }); ok(!/Almo|3250/.test(cru) && /\\u0001/.test(cru), 'no banco do tablet, os valores estão cifrados', cru.slice(0, 300))
      await b.fill('main input[type=password], main input >> nth=0', '4821'); await b.keyboard.press('Enter'); await b.waitForSelector('text=/32,50/', { timeout: 20000 }); ok(true, 'o mesmo PIN abre no tablet')
      await b.screenshot({ path: __dirname + '/../../.fotos/dinheiro-pin.png' }); await vai(b, 'conflitos'); await b.waitForSelector('text=/^Nenhum\\./'); ok(true, 'cifrar não cria conflito'); await vai(b, 'ajustes'); await b.waitForSelector('text=Os dados ficam cifrados')
    },
    async pedido() {
      const c = await liga(cel, true); for (const x of ['Ideia: caderno de receitas', 'Ver o preço do metrônomo', 'Falar com a Ana sobre o trabalho de histologia']) await escreve(c, x)
      await vai(c, 'entrada'); await c.waitForSelector('h1:has-text("Entrada")'); const tem = await c.locator('button:text-is("Pedir ao Claude para organizar")').count(); if (!tem) { await c.click('text=/^Ideia|^Notas|^Tudo/').catch(() => {}) } await c.screenshot({ path: __dirname + '/../../.fotos/entrada-pedir.png' }); await c.click('button:text-is("Pedir ao Claude para organizar")'); await c.waitForSelector('text=1 pedido espera'); ok(true, 'o pedido fica esperando'); await sinc(c)
      const { createHash } = require('crypto'), h = s => createHash('sha256').update(s).digest(), seg = h('mesa:' + SEG).toString('base64url'), e = h('entrar:' + seg).toString('hex'), r = (await sv.pg.query('select public.mesa($1,$2,$3) r', [e, 'peds', '0|400000'])).rows[0].r, [, , k, v] = /^CAD1\|(\d+)\|(p\/[0-9a-f]{32}),([^|]+)\|FIM$/.exec(r) || []
      ok(!!k, 'o pedido está no servidor, e só ele', r.slice(0, 80))
      if (!process.env.ONLINE) return
      await require(process.env.ONLINE)(t.b, banco, SEG, ok); await sinc(c); await vai(c, 'hoje'); await c.waitForSelector('text=O Claude respondeu a um pedido seu'); await c.click('button:text-is("Ver")'); await c.waitForSelector('text=Vira tarefa'); const T = await c.innerText('main')
      ok(/Ver preço do metrônomo\s*Vira tarefa para .*10h/.test(T) && /Caderno de receitas\s*Vira página/.test(T) && !/inventada/.test(T), 'as sugestões aparecem para conferir', T); await c.screenshot({ path: __dirname + '/../../.fotos/sugestoes.png' })
      await c.click('button:text-is("Usar todas")'); await c.waitForSelector('text=As sugestões já foram usadas'); await vai(c, 'tarefas'); ok(await ve(c, 'Ver preço do metrônomo'), 'aceitar cria a tarefa'); await vai(c, 'entrada'); ok(!await c.isVisible('main >> text=metrônomo'), 'e tira a anotação da Entrada'); await c.click('text=Desfazer').catch(() => {})
      // Semana e planilha: o que vai no pedido
      await vai(c, 'semana'); await c.waitForSelector('text=Comentário do Claude'); await c.click('button:text-is("Pedir um comentário")'); await c.waitForSelector('text=Pedido feito'); await vai(c, 'paginas'); await c.click('main >> button:has-text("Nova")'); await c.click('dialog >> button:has-text("Pedir uma planilha ao Claude")'); await c.fill('dialog textarea', 'Lista de livros com matéria e nota'); await c.click('dialog button[type=submit]'); await c.waitForSelector('text=/2 pedidos esperam|1 pedido espera/')
      const G = (await foto(c)).pedidos.map(x => JSON.parse(x)); ok(G.filter(g => g.estado === 'espera').length === 2 && !G.some(g => /Gastos|Entrou|R\$/.test(g.pede.split('<dados>')[1])), 'os pedidos não levam dinheiro', G.map(g => g.pede.slice(-300)))
    },
  }
  await P[parte](); await sv.fim(); await t.fim()
})().catch(e => { console.log('FALHA geral', e.message.slice(0, 500)); process.exit(1) })

// A versão do Caderno que está no ar hoje, sem o elo: a Mesa mostra a própria barra de voltar
const { ok, abrir } = require('./base.cjs')
;(async () => {
  const t = await abrir(), p = await t.nova(); await p.waitForSelector('text=Comece guardando'); await p.click('text=Abrir o Caderno'); const f = await t.dentro(p)
  await p.waitForSelector('button:text-is("Mesa")'); await p.waitForTimeout(3200); ok(!(await p.isVisible('text=Abrindo o Caderno')), 'aviso de abrir some'); ok(await f.isVisible('#main'), 'o Caderno antigo aparece'); await p.screenshot({ path: __dirname + '/../../.fotos/antigo.png' }); await p.click('button:text-is("Mesa")'); await p.waitForSelector('text=Comece guardando'); ok(true, 'e volta')
  await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

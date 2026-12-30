// Muitos dados: 4000 tarefas, 3000 itens na Entrada e 600 notas do Caderno, com o processador 4 vezes mais lento
const { ok, abrir } = require('./base.cjs')
;(async () => {
  const t = await abrir({ semCaderno: true }), p = await t.nova(); await p.waitForSelector('text=Comece guardando')
  await p.evaluate(async () => {
    const por = (nome, v, poe) => new Promise((ok, no) => { const r = indexedDB.open(nome, v); r.onsuccess = () => { const d = r.result, x = d.transaction([...d.objectStoreNames].filter(n => poe[n]), 'readwrite'); for (const n in poe) for (const [o, k] of poe[n]) k === undefined ? x.objectStore(n).put(o) : x.objectStore(n).put(o, k); x.oncomplete = () => { d.close(); ok() }; x.onerror = () => no(x.error) }; r.onerror = () => no(r.error) })
    const P = 'comprar estudar ligar revisar levar histologia fisiologia violão banco médico relatório casa carro livro prova treino'.split(' '), f = i => Array.from({ length: 6 }, (_, k) => P[(i * 7 + k * k * 3 + (i >> k)) % P.length]).join(' ') + ' ' + i, D = 864e5, h = Date.now(), dia = n => { const d = new Date(h + n * D); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }
    const base = i => ({ criado: h - i * 6e4, mudado: h - i * 6e4, ap: 'teste', rev: 1 })
    await por('mesa', undefined, { tarefas: Array.from({ length: 4000 }, (_, i) => [{ id: 't' + i, titulo: f(i), estado: i % 5 ? 'feita' : 'aberta', ...(i % 5 ? { feita: h - i * 1e6 } : i % 3 ? { vence: dia(((i * 7) % 97) - 4) } : {}), ...base(i) }]), entrada: Array.from({ length: 3000 }, (_, i) => [i % 3 ? { id: 'e' + i, tipo: 'nota', texto: f(i) + '\n' + f(i + 1), ...base(i) } : { id: 'e' + i, tipo: 'despesa', texto: f(i), centavos: i * 7, dia: dia(-(i % 60)), ...base(i) }]) })
    await por('elo', undefined, { notas: Array.from({ length: 600 }, (_, i) => [{ id: 'n' + i, t: f(i), mat: '', mod: i, txt: Array.from({ length: 120 }, (_, k) => f(i * 3 + k)).join(' ') }, 'n' + i]) })
  })
  const cdp = await t.x.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  const a = Date.now(); await p.reload(); await p.waitForSelector('h2:has-text("Tarefas de hoje")'); const abre = Date.now() - a
  // Do toque até a tela pintada
  const mede = (faz, pronto) => p.evaluate(async ([faz, pronto]) => { const a = performance.now(); eval(faz); while (!document.querySelector(pronto)) await new Promise(r => requestAnimationFrame(r)); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); return Math.round(performance.now() - a) }, [faz, pronto])
  const R = { abre }; await p.waitForTimeout(800)
  R.captura = await mede(`document.querySelector('[aria-label=Capturar]').click()`, 'dialog textarea'); const tl = []
  for (const c of 'corda sexta 18h') tl.push(await p.evaluate(async c => { const e = document.querySelector('dialog textarea'), s = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set, a = performance.now(); s.call(e, e.value + c); e.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); return Math.round(performance.now() - a) }, c)); R.letraCaptura = Math.max(...tl)
  await p.keyboard.press('Escape'); await p.waitForSelector('dialog', { state: 'detached' })
  R.concluir = await mede(`const b=document.querySelector('main [aria-label^="Concluir"]');b.id='um';b.click()`, '[role=status] button'); await p.waitForTimeout(600)
  for (const [n, h1] of [['tarefas', 'Nova'], ['entrada', 'Virar tarefa'], ['hoje', 'Passar para hoje']]) { R[n] = await p.evaluate(async ([n, s]) => { const a = performance.now(); location.hash = '#/' + n; while (![...document.querySelectorAll('main button')].some(b => b.textContent.includes(s))) await new Promise(r => requestAnimationFrame(r)); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); return Math.round(performance.now() - a) }, [n, h1]); await p.waitForTimeout(500) }
  R.busca = await mede(`document.querySelector('[aria-label=Buscar]').click()`, '[role=option]'); await p.waitForTimeout(1500); const lb = []
  for (const c of 'violao prova') lb.push(await p.evaluate(async c => { const e = document.querySelector('[role=combobox]'), s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set, a = performance.now(); s.call(e, e.value + c); e.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); return Math.round(performance.now() - a) }, c)); R.letraBusca = lb
  await p.waitForSelector('[role=option]:has-text("violão")'); console.log(JSON.stringify(R))
  ok(R.captura < 100 * 2 && R.concluir < 400, 'captura e concluir rápidos com processador 4x mais lento', R); await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

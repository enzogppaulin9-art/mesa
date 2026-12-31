// node testes/telas/modver.cjs <mini|cel|tab|pc>: módulos com um ano de dados e palavras enormes. Mede sobra para o lado, botões pequenos, tempo de abrir cada tela e o uso sem internet
const { ok, abrir } = require('./base.cjs'), F = __dirname + '/../../.fotos/'
const [n = 'cel'] = process.argv.slice(2), [w, h, cor] = { mini: [330, 640, 'dark'], cel: [384, 800, 'light'], tab: [800, 1232, 'dark'], pc: [1366, 820, 'light'] }[n]
;(async () => {
  const t = await abrir({ semCaderno: true, contexto: { viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900, colorScheme: cor } })
  const p = await t.nova('/mesa/', p => p.clock.install({ time: new Date('2026-12-30T10:00:00-03:00') }))
  const vai = async (u, ms = 350) => { await p.evaluate(u => { location.hash = '#/' + u }, u); await p.waitForTimeout(ms) }
  await vai('ajustes'); await p.click('label:has-text("Mostrar a agenda")')
  await vai('treino'); await p.click('button:has-text("Usar esta semana")'); for (const u of ['musicas', 'dinheiro', 'foco', 'atendimentos']) await vai(u)
  await p.evaluate(() => new Promise(r => {
    const G = 'x'.repeat(120), q = indexedDB.open('mesa'), dia = i => { const d = new Date(Date.UTC(2026, 11, 30 - i)); return d.toISOString().slice(0, 10) }
    q.onsuccess = () => {
      const T = q.result.transaction('linhas', 'readwrite'), s = T.objectStore('linhas'); let o = 1000
      const p = (base, id, v) => s.put({ id, base, ordem: o++, criado: 1, mod: 1, v })
      p('m-exercicios', 'xg', { nome: G, dia: 'b', bloco: 'tr', conta: 'reps', series: 3, alvo: 8, desc: 60, niveis: `${G}; Outro`, nivel: G, notas: G })
      s.getAll().onsuccess = e => {
        const X = e.target.result.filter(l => l.base === 'm-exercicios' && l.v.bloco === 'tr')
        for (let i = 1; i < 365; i++) { const d = dia(i), k = 'abc'[i % 3]; if (i % 7 === 0) { p('m-treinos', 'c' + i, { data: d, tipo: 'corrida', estado: 'feito', min: 30, esforco: 5 }); p('m-corridas', 'co-c' + i, { data: d, km: 5 + i % 4, min: 27 + i % 5, esforco: 6, rota: i === 7 ? G : 'Parque' }) } else if (i % 2) { p('m-treinos', 't' + i, { data: d, tipo: k, estado: 'feito', min: 45, esforco: 7 }); for (const x of X.filter(x => x.v.dia === k)) for (let j = 1; j < 4; j++) p('m-series', `s${i}${x.id}${j}`, { data: d, ex: [x.id], nivel: x.v.nivel, n: j, valor: 8 + (400 - i) % 9, treino: 't' + i }) } }
        const N = ['bronze', 'prata', 'ouro', 'diamante']
        for (let i = 0; i < 300; i++) p('m-musicas', 'mu' + i, { titulo: i ? 'Música ' + i : G, artista: i ? 'Artista ' + i % 40 : G, tom: 'F#m', nivel: N[i % 4], bh: 'bh' + (1 + i % 3), graus: i ? 'I V VIm IV' : 'I V VIm IV '.repeat(20), ultima: i % 3 ? dia(i) : undefined, notas: G })
        for (let i = 0; i < 1500; i++) p('m-dinheiro', 'di' + i, { data: dia(i / 4 | 0), descricao: i ? 'Compra ' + i : G, valor: i % 20 ? -(500 + i * 7) : 250000, categoria: ['alimentacao', 'transporte', 'lazer', 'casa'][i % 4], forma: 'pix' })
        for (let i = 0; i < 500; i++) p('m-focos', 'fo' + i, { data: dia(i / 2 | 0), hora: '10:00', min: 25, sobre: i ? 'Assunto ' + i % 5 : G })
        for (let i = 0; i < 120; i++) p('m-clientes', 'cl' + i, { nome: i ? 'Cliente ' + i : G, fone: '11 91234-5678', notas: G })
        p('m-servicos', 'sg', { nome: G, min: 60, preco: 12345678 })
        for (let i = 0; i < 400; i++) p('m-atendimentos', 'at' + i, { data: dia(i / 2 - 6 | 0), hora: `${9 + i % 8}:00`.padStart(5, '0'), cliente: ['cl' + i % 120], servicos: i % 9 ? ['m-servicos-1'] : ['sg'], valor: 5000, min: 45, estado: i / 2 < 7 ? 'marcado' : 'feito', forma: 'pix' })
      }
      T.oncomplete = () => (q.result.close(), r())
    }
  }))
  const R = []
  const mede = async nome => {
    const x = await p.evaluate(() => {
      const passa = e => { for (let q = e.parentElement; q; q = q.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(q).overflowX)) return true; return false }
      const L = [...document.querySelectorAll('main *, dialog[open] *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > screen.width + 1 && !e.closest('.sr-only') && getComputedStyle(e).position !== 'absolute' && !passa(e) })
      const m = [...document.querySelectorAll('main button, main a, main summary, dialog[open] button')].filter(e => { const b = e.getBoundingClientRect(); return b.height && b.height < (e.closest('.agenda') ? 20 : 32) })
      const s = Math.max(document.documentElement.scrollWidth - screen.width, ...[...document.querySelectorAll('dialog[open], dialog[open] > div, dialog[open] > div > div')].map(d => d.scrollWidth - d.clientWidth), 0)
      return s > 0 || L.length || m.length ? [s, L.slice(0, 2).map(e => e.outerHTML.slice(0, 120)), m.slice(0, 2).map(e => e.outerHTML.slice(0, 120))] : null
    })
    if (x) R.push([nome, ...x]); await p.screenshot({ path: `${F}m-${n}-${nome}.png` })
  }
  const fecha = async () => { await p.keyboard.press('Escape'); await p.waitForSelector('dialog[open]', { state: 'detached' }) }
  await p.reload(); await p.waitForSelector('main'); await p.waitForTimeout(700)
  const treino = 'treino/fazer-tr-2026-12-30-b'
  for (const [u, s] of [['hoje'], ['mais'], ['treino'], ['treino/evolucao'], ['treino/exercicios', 'main button:has-text("xxx")'], ['treino/semana'], ['musicas', 'main button:has-text("xxx")'], ['dinheiro', 'main button:has-text("xxx")'], ['foco', 'button:has-text("À mão")'], ['atendimentos', 'button:has-text("Horário")'], [treino, 'button:has-text("Terminar")'], ['p/m-dinheiro'], ['p/m-musicas']]) {
    await vai(u, 900); await mede(u.replace(/\W/g, '-').slice(0, 20)); if (u === 'musicas') await p.fill('main input[type=search]', 'xxx'); if (s) { await p.locator(s).first().click(); await p.waitForTimeout(250); await mede(u.replace(/\W/g, '-').slice(0, 20) + '-d'); await fecha() }
  }
  // Exercício de nome enorme, no fim da lista
  await vai(treino); await p.locator('ol[aria-label="Exercícios do treino"] button').last().click(); await p.waitForTimeout(250); await mede('fazer-enorme'); await p.click('button[aria-label^="Sair"]')
  await vai('atendimentos'); for (const a of ['Clientes', 'Serviços']) { await p.locator('main label', { hasText: a }).click(); await p.waitForTimeout(200); await mede('atende-' + a.slice(0, 3)); if (a === 'Clientes') await p.fill('main input[type=search]', 'xxx'); await p.locator('main li button:has-text("xxx")').first().click(); await p.waitForTimeout(200); await mede('atende-' + a.slice(0, 3) + '-d'); await fecha() }
  ok(!R.length, 'nada sobra para o lado nem fica pequeno demais para tocar', R.slice(0, 5))
  // Sem internet, e com o tempo de abrir cada tela
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await p.waitForTimeout(500); await t.semRede(); await p.reload(); await p.waitForSelector('main'); await p.waitForTimeout(800)
  const C = { treino: 'Esta semana', 'treino/evolucao': 'Evolução', musicas: '301 músicas|300 músicas', dinheiro: 'Para onde foi', foco: 'Registros', atendimentos: 'Horário' }, O = {}
  for (const v of [0, 1]) for (const [u, s] of Object.entries(C)) { await vai('hoje', 250); const z = Date.now(), q = await p.evaluate(async ([u, s]) => { const a = performance.now(), r = new RegExp(s); location.hash = '#/' + u; while (!r.test(document.querySelector('main').innerText)) { await new Promise(k => { const c = new MessageChannel(); c.port1.onmessage = k; c.port2.postMessage(0) }); if (performance.now() - a > 4000) return -1 } return Math.round(performance.now() - a) }, [u, s]); O[u] = q < 0 ? q : Math.max(q, Date.now() - z) }
  ok(Object.values(O).every(x => x >= 0 && x < 250), 'sem internet, todas abrem na hora mesmo com um ano de dados (ms): ' + JSON.stringify(O), O); console.log(JSON.stringify(O))
  await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

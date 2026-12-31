// node testes/telas/ver4.cjs <mini|cel|tab|pc>: hábitos, metas e semana com um ano de dados e palavras enormes. Mede sobra para o lado, botões pequenos, tempo de abrir cada tela e o uso sem internet
const { ok, abrir } = require('./base.cjs'), F = __dirname + '/../../.fotos/'
const [n = 'cel'] = process.argv.slice(2), [w, h, cor] = { mini: [330, 640, 'dark'], cel: [384, 800, 'light'], tab: [800, 1232, 'dark'], pc: [1366, 820, 'light'] }[n]
;(async () => {
  const t = await abrir({ semCaderno: true, contexto: { viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900, colorScheme: cor } })
  const p = await t.nova('/mesa/', p => p.clock.install({ time: new Date('2026-12-30T10:00:00-03:00') }))
  const vai = async (u, ms = 350) => { await p.evaluate(u => { location.hash = '#/' + u }, u); await p.waitForTimeout(ms) }
  await vai('ajustes'); await p.click('label:has-text("Mostrar a agenda")')
  await vai('treino'); await p.click('button:has-text("Usar esta semana")'); for (const u of ['musicas', 'dinheiro', 'foco', 'metas', 'habitos', 'semana', 'atendimentos']) await vai(u, 600)
  await p.evaluate(() => new Promise(r => {
    const G = 'x'.repeat(120), q = indexedDB.open('mesa'), dia = i => { const d = new Date(Date.UTC(2026, 11, 30 - i)); return d.toISOString().slice(0, 10) }
    q.onsuccess = () => {
      const T = q.result.transaction(['linhas', 'tarefas'], 'readwrite'), s = T.objectStore('linhas'); let o = 1000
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
      const ho = 'todo dias vezes'.split(' ')
      for (let i = 0; i < 20; i++) p('m-habitos', 'ha' + i, { nome: i ? 'Hábito ' + i : G, jeito: ho[i % 3], dias: ['d1', 'd2', 'd3', 'd4', 'd5'], vezes: 3, ini: dia(360), notas: G, ...(i % 4 === 1 && { quanto: 8, unid: i === 1 ? G.slice(0, 20) : 'copos' }), ...(i % 5 === 2 && { auto: ['treino', 'corrida', 'foco', 'musica'][i % 4] }), meta: ['me0'] })
      for (let i = 0; i < 360; i++) for (let k = 0; k < 20; k++) if ((i * 7 + k * 3) % 11 > 2) p('m-marcas', `hb-ha${k}-${dia(i).replaceAll('-', '')}`, { data: dia(i), habito: ['ha' + k], n: k % 4 === 1 ? 8 : 1 })
      for (let i = 0; i < 12; i++) p('m-folgas', 'fg' + i, { de: dia(i * 30 - 20), ate: dia(i * 30 - 23), motivo: G })
      const md = ['mao', 'km', 'treinos', 'foco', 'musicas', 'praticas', 'sobra', 'gasto', 'habito', 'marcos']
      for (let i = 0; i < 40; i++) p('m-metas', 'me' + i, { nome: i ? 'Meta ' + i : G, alcance: ['ano', 'trimestre', 'mes', 'semana'][Math.min(3, i % 6)], ini: '2026-01-01', fim: '2026-12-31', repete: i % 6 > 1, medida: md[i % 10], alvo: i === 0 ? 1234567890 : 40, unid: i ? 'livros' : G.slice(0, 20), estado: i > 34 ? 'feita' : 'ativa', fechada: i > 34 ? dia(1) : undefined, detalhe: i % 10 === 8 ? '{"habito":"ha3"}' : undefined, mae: i % 6 ? ['me' + (i - 1)] : undefined, notas: G })
      for (let i = 0; i < 200; i++) p('m-progresso', 'pg' + i, { data: dia(i * 1.7 | 0), meta: ['me' + i % 4 * 10], valor: i, nota: G })
      for (let i = 1; i < 50; i++) p('m-semanas', 'sem-' + dia(2 + i * 7).replaceAll('-', ''), { data: dia(2 + i * 7), feita: dia(i * 7), como: 'boa', reflexao: i % 3 ? G : 'Boa semana', p1: G, tarefas: 5, treinos: 3 })
      const tt = T.objectStore('tarefas'); for (let i = 0; i < 600; i++) tt.put({ id: 'ta' + i, criado: 1, mod: 1, titulo: i ? 'Tarefa ' + i : G, estado: i % 4 ? 'feita' : 'aberta', ...(i % 4 ? { feitaEm: Date.now() - i * 5e7 } : { vence: dia(i / 10 | 0) }), ...(i % 7 === 0 && { meta: 'me9' }) })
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
    if (x) R.push([nome, ...x]); await p.screenshot({ path: `${F}v4-${n}-${nome}.png` })
  }
  const fecha = async () => { await p.keyboard.press('Escape'); await p.waitForSelector('dialog[open]', { state: 'detached' }) }
  await p.reload(); await p.waitForSelector('main'); await p.waitForTimeout(700)
  for (const [u, s] of [['hoje'], ['habitos', 'button:has-text("Novo")'], ['habitos/ha0', 'button:has-text("Mudar")'], ['habitos/ha1'], ['metas', 'button:has-text("Nova meta")'], ['metas/me0', 'button:has-text("Anotar")'], ['metas/me1'], ['metas/me7'], ['metas/me9', 'button:has-text("Mudar")'], ['semana'], ['semana/rever-2026-12-28/1'], ['semana/rever-2026-12-28/2'], ['semana/rever-2026-12-28/3'], ['semana/rever-2026-12-28/4'], ['semana/rever-2026-12-28/5']]) {
    const K = u.replace(/\W/g, '-').replace('semana-rever-2026-12-28', 'rever').slice(0, 20); await vai(u, 700); await mede(K); if (s) { await p.locator('main ' + s).first().click(); await p.waitForTimeout(250); await mede(K + '-j'); await fecha() }
  }
  await vai('habitos'); await p.locator('main button:has-text("Planejar")').click({ timeout: 4000 }).catch(e => ok(false, 'clicar em Planejar', R.slice(0, 6))); await p.waitForTimeout(200); await mede('descanso'); await fecha()
  ok(!R.length, 'nada sobra para o lado nem fica pequeno demais para tocar', R.slice(0, 5))
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await p.waitForTimeout(500); await t.semRede(); await p.reload(); await p.waitForSelector('main'); await p.waitForTimeout(900)
  const C = { hoje: 'Metas', habitos: 'Constância', 'habitos/ha1': 'Constância', metas: 'Meta 1', 'metas/me1': 'Metas menores', semana: 'por semana', 'semana/rever-2026-12-28/1': 'Mais alguma', 'semana/rever-2026-12-28/2': 'Na anterior', 'semana/rever-2026-12-28/4': 'andando|Chegou|Parada|Prazo' }, O = {}
  for (const v of [0, 1]) for (const [u, s] of Object.entries(C)) { await vai('tarefas', 250); O[u] = await p.evaluate(async ([u, s]) => { const a = performance.now(), r = new RegExp(s); location.hash = '#/' + u; for (;;) { await new Promise(q => requestAnimationFrame(q)); if (r.test(document.querySelector('main').innerText)) return Math.round(performance.now() - a); if (performance.now() - a > 5000) return -1 } }, [u, s]) }
  ok(Object.entries(O).every(([k, x]) => x >= 0 && x < (k === 'hoje' ? 600 : 400)), 'sem internet, todas abrem na hora mesmo com um ano de dados (ms)', O); console.log(JSON.stringify(O))
  // Marcar com tudo carregado
  await vai('habitos', 500); const ms = await p.evaluate(async () => { const b = [...document.querySelectorAll('main li button[aria-label*="30"]')][3], x = b.outerHTML, a = performance.now(); b.click(); for (;;) { await new Promise(q => requestAnimationFrame(q)); if (!b.isConnected || b.outerHTML !== x || document.querySelector('dialog[open]')) return Math.round(performance.now() - a); if (performance.now() - a > 3000) return -1 } })
  ok(ms >= 0 && ms < 400, 'marcar um hábito responde na hora', ms); console.log('marcar', ms)
  await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

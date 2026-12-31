// node testes/telas/modplan.cjs <arquivo|link|pin> [pc]: planilhas da pessoa dentro de Dinheiro e de Músicas, de arquivo, do Google Drive (pelo Caderno) e das que já estavam na Mesa
const { ok, abrir } = require('./base.cjs'), { deflateSync, strToU8 } = require('fflate'), F = __dirname + '/../../.fotos/'
const [jeito = 'arquivo', pc] = process.argv.slice(2)
// Direto da memória: o Chromium dos testes não abre arquivo com acento no caminho
const csv = (n, L) => ({ name: n + '.csv', mimeType: 'text/csv', buffer: Buffer.from(L.join('\n')) })
const CONTAS = ['Conta;Valor;Vence;Pago', ...['Aluguel', 'Luz', 'Água', 'Internet', 'Celular'].map((c, i) => `${c};${100 + i},50;${10 + i}/01/2027;${i % 2 ? 'sim' : 'não'}`)]
const link = (x, O = '') => O + '/mesa/#/importar/XLS1.' + Buffer.from(deflateSync(strToU8(JSON.stringify(x)))).toString('base64url')
;(async () => {
  const t = await abrir({ semCaderno: true, pc: !!pc, contexto: { permissions: ['clipboard-read', 'clipboard-write'] } }), p = await t.nova('/mesa/')
  globalThis.P = p; const vai = async (u, ms = 350) => { await p.evaluate(u => { location.hash = '#/' + u }, u); await p.waitForTimeout(ms) }, texto = (s = 'main') => p.locator(s).first().innerText(), rota = () => p.evaluate(() => location.hash)
  const tudo = l => p.evaluate(async l => { const r = indexedDB.open('mesa'); await new Promise(k => (r.onsuccess = k)); return new Promise(k => { const q = r.result.transaction(l).objectStore(l).getAll(); q.onsuccess = () => k(q.result) }) }, l)
  const quadro = n => p.locator(`section[aria-label="${n}"]`), b = (n, em = 'main') => p.locator(em).getByRole('button', { name: n }), traz = async (de, arq) => { await vai(de); await p.setInputFiles('input[type=file]', arq); await p.locator('main button:has-text("Importar")').last().click() }
  await vai('dinheiro'); await vai('musicas')
  if (jeito === 'arquivo') {
    // Pelo botão, de dentro do Dinheiro
    await vai('dinheiro'); await p.locator('main').getByText('Planilhas', { exact: true }).first().click(); await p.waitForTimeout(250); ok(await rota() === '#/dinheiro/planilhas', 'a troca leva às planilhas do Dinheiro', await rota()); await b('Adicionar planilha').click(); await p.waitForSelector('main input[type=file]', { state: 'attached' })
    ok(/Planilha em Dinheiro/.test(await texto()) && /Google Drive/.test(await texto()), 'a tela oferece arquivo e Google Drive', await texto()); await p.screenshot({ path: F + `mp-${pc || 'cel'}-traz.png` })
    await p.setInputFiles('input[type=file]', csv('Contas da casa', CONTAS)); await p.locator('main button:has-text("Importar 5 linhas")').click(); await quadro('Contas da casa').locator('[role=grid]').waitFor()
    ok(await rota() === '#/dinheiro/planilhas' && /Aluguel/.test(await quadro('Contas da casa').innerText()), 'guardada, ela já aparece aberta em Dinheiro'); await p.waitForTimeout(300); await p.screenshot({ path: F + `mp-${pc || 'cel'}-dinheiro.png` })
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= screen.width + 1), 'nada sobra para o lado')
    // Editar ali mesmo
    const P = (await tudo('paginas')).find(x => x.nome === 'Contas da casa'); ok(P.modulo === 'dinheiro', 'fica guardada dentro do módulo', P)
    await vai('paginas'); ok(!/Contas da casa/.test(await texto()), 'não se mistura com as Páginas'); await vai('painel', 500); ok(!await quadro('Contas da casa').count(), 'nem aparece no Painel sem pedir')
    // No Painel, se ele quiser
    await b('Planilhas').click(); const cx = p.locator('dialog label', { hasText: 'Contas da casa' }); ok(/Em Dinheiro/.test(await cx.innerText()), 'a lista do Painel oferece a do Dinheiro', await texto('dialog')); await cx.locator('input').check(); await p.keyboard.press('Escape'); await quadro('Contas da casa').waitFor(); ok(1, 'e ela vai para o Painel')
    await quadro('Contas da casa').getByRole('button', { name: /Opções/ }).click(); await b('Tirar do Painel', 'dialog').click(); await p.waitForTimeout(250); ok(!await quadro('Contas da casa').count(), 'tirar do Painel'); await vai('dinheiro/planilhas'); ok(await quadro('Contas da casa').count() === 1, 'continua em Dinheiro')
    // Uma que já estava nas Páginas passa para Músicas e continua no Painel
    await traz('importar', csv('Repertório do bar', ['Música;Tom', ...[1, 2, 3, 4].map(i => `Canção ${i};${'CDEG'[i - 1]}`)])); await p.waitForSelector('[role=grid]'); await vai('painel', 500); ok(await quadro('Repertório do bar').count() === 1, 'solta, aparece no Painel')
    await vai('musicas/planilhas'); await b('Adicionar planilha').click(); await p.locator('main button', { hasText: 'Repertório do bar' }).click(); await quadro('Repertório do bar').waitFor(); ok(await rota() === '#/musicas/planilhas', 'levada para Músicas com um toque', await rota())
    await vai('painel', 500); ok(await quadro('Repertório do bar').count() === 1, 'e continua no Painel, como estava'); await vai('paginas'); ok(!/Repertório do bar/.test(await texto()), 'sai das Páginas')
    // Em tela cheia: volta para o módulo, renomeia, muda de lugar, exclui e desfaz
    await vai('dinheiro/planilhas', 500); await quadro('Contas da casa').getByRole('button', { name: /tela cheia/ }).click(); await p.waitForSelector('[aria-label="Nome da página"]'); await p.waitForTimeout(500); ok(await p.locator('main a[href="#/dinheiro/planilhas"]').count() > 0, 'o caminho de volta é o Dinheiro')
    await p.fill('[aria-label="Nome da página"]', 'Contas de janeiro'); await p.keyboard.press('Enter'); await p.click('[aria-label="Mais opções"]'); await p.click('dialog >> text=Duplicar'); await p.waitForTimeout(500); ok((await tudo('paginas')).filter(x => x.modulo === 'dinheiro' && /Contas de janeiro/.test(x.nome)).length === 2, 'a cópia também fica em Dinheiro')
    await p.click('[aria-label="Mais opções"]'); await p.click('dialog >> text=Mover para outro lugar'); await p.click('dialog >> button:text-is("Páginas")'); await p.waitForTimeout(300); await vai('paginas'); ok(/Contas de janeiro \(cópia\)/.test(await texto()), 'volta para as Páginas quando ele quiser', await texto())
    await vai('p/' + P.id, 600); await p.click('[aria-label="Mais opções"]'); await p.click('dialog >> text=Excluir'); await p.waitForTimeout(400); ok(await rota() === '#/dinheiro/planilhas' && !await quadro('Contas de janeiro').count(), 'excluir volta para o Dinheiro', await rota()); await p.click('button:has-text("Desfazer")'); await quadro('Contas de janeiro').waitFor(); ok(1, 'e desfazer traz de volta')
    // As que vêm com o app continuam fixas
    await vai('p/m-dinheiro', 600); await p.click('[aria-label="Mais opções"]'); ok(!await p.locator('dialog button', { hasText: /Excluir|Mover para/ }).count() && /não se exclui/.test(await texto('dialog')), 'a planilha dos lançamentos continua fixa, e a tela diz por quê'); await p.keyboard.press('Escape')
    await p.keyboard.press('Control+k'); await p.fill('[role=combobox]', 'aluguel'); await p.locator('[role=option]', { hasText: 'Linha de Contas de janeiro' }).first().waitFor(); ok(1, 'a busca acha o que está nela')
  }
  if (jeito === 'link') {
    const csvs = CONTAS.join('\n'), q = await t.nova(link({ n: 'Gastos do carro.csv', d: 'dinheiro', csv: csvs })); await q.waitForSelector('main >> text=Gastos do carro'); ok(!(await q.evaluate(() => location.href)).includes('XLS1'), 'a planilha sai do endereço'); ok(/Planilha em Dinheiro/.test(await q.innerText('main')), 'e já sabe para onde vai')
    await q.reload(); await q.waitForSelector('main button:has-text("Importar 5 linhas")'); ok(1, 'se a página recarregar antes de guardar, ela não se perde'); await q.click('main button:has-text("Importar 5 linhas")'); await q.waitForSelector('section[aria-label="Gastos do carro"] [role=grid]'); ok(1, 'guardada em Dinheiro'); await q.waitForTimeout(300)
    await q.evaluate(() => { location.hash = '#/importar' }); await q.waitForTimeout(500); ok(!/Gastos do carro/.test(await q.innerText('main')), 'depois de guardar, não volta a aparecer')
    // Com a Mesa já aberta em outra tela, e desistindo
    await p.evaluate(u => { location.hash = u.split('#')[1] }, link({ n: 'Sons', d: 'musicas', csv: 'Som;Nota\na;1\nb;2\nc;3' })); await p.waitForSelector('main >> text=Planilha em Músicas'); await p.waitForSelector('main button:has-text("Importar 3 linhas")'); await vai('hoje'); await vai('importar', 500); ok(!/Sons/.test(await texto()), 'sair sem guardar é desistir')
    // Colada, cortada e sem destino
    const inteiro = link({ n: 'Solta', csv: 'Som;Nota\na;1\nb;2\nc;3' }, 'https://exemplo.com'); await p.evaluate(s => navigator.clipboard.writeText(s), inteiro.slice(0, -14)); await b('Colar').click(); await p.waitForSelector('text=chegou incompleta'); ok(1, 'cortada no caminho, avisa'); await p.evaluate(s => navigator.clipboard.writeText(s), inteiro); await b('Colar').click(); await p.click('main button:has-text("Importar 3 linhas")'); await p.waitForSelector('[role=grid]'); ok((await tudo('paginas')).find(x => x.nome === 'Solta')?.modulo === undefined, 'sem destino, vai para as Páginas')
    await vai('importar/' + 'XLS1.lixo'); await p.waitForSelector('text=chegou incompleta'); ok(1, 'link estragado avisa e não quebra')
  }
  if (jeito === 'pin') {
    await traz('importar/no-dinheiro', csv('Reserva', CONTAS)); await quadro('Reserva').locator('[role=grid]').waitFor(); await vai('painel'); await b('Planilhas').click(); await p.locator('dialog label', { hasText: 'Reserva' }).locator('input').check(); await p.keyboard.press('Escape'); await quadro('Reserva').waitFor()
    await vai('ajustes'); await p.click('button:has-text("Criar PIN")'); for (const i of await p.locator('dialog input').all()) await i.fill('1234'); await p.keyboard.press('Enter'); await p.waitForSelector('dialog >> text=/código/i', { timeout: 15000 }); await p.waitForTimeout(400); await p.locator('dialog button').last().click(); await p.waitForTimeout(400)
    const Pg = (await tudo('paginas')).find(x => x.nome === 'Reserva'), cruas = async id => JSON.stringify((await tudo('linhas')).filter(l => l.base === id)); ok(!/Aluguel|Internet/.test(await cruas(Pg.id)), 'com o PIN, as linhas dela ficam cifradas no aparelho')
    await p.reload(); await p.waitForSelector('main'); await vai('painel', 700); ok(!await quadro('Reserva').count() && !/Aluguel/.test(await texto('body')), 'fechado, ela some do Painel'); await b('Planilhas').count() && await b('Planilhas').click(); ok(!/Reserva/.test(await p.locator('body').innerText()), 'e da lista'); await p.keyboard.press('Escape')
    await p.keyboard.press('Control+k'); await p.fill('[role=combobox]', 'aluguel'); await p.waitForTimeout(500); ok(!await p.locator('[role=option]', { hasText: 'Linha de' }).count(), 'a busca não mostra'); await p.keyboard.press('Escape'); await p.waitForTimeout(200)
    // Link do Caderno com o PIN fechado: primeiro o PIN, e a planilha espera
    await p.evaluate(u => { location.hash = u.split('#')[1] }, link({ n: 'Dívidas', d: 'dinheiro', csv: CONTAS.join('\n') })); await p.waitForSelector('main input'); ok(!/Aluguel/.test(await texto()), 'com o PIN fechado, pede o PIN antes'); await p.fill('main input', '1234'); await p.keyboard.press('Enter'); await p.waitForSelector('main button:has-text("Importar 5 linhas")', { timeout: 15000 }); await p.click('main button:has-text("Importar 5 linhas")'); await quadro('Dívidas').locator('[role=grid]').waitFor(); ok(/Aluguel/.test(await quadro('Dívidas').innerText()), 'aberto o PIN, entra e aparece'); await p.waitForTimeout(400)
    const D = (await tudo('paginas')).find(x => x.nome === 'Dívidas'); ok(!/Aluguel/.test(await cruas(D.id)), 'e já é guardada cifrada'); ok(/ficam cifradas/.test(await texto()), 'a tela diz o que o PIN protege')
    await vai('p/' + D.id, 600); await p.click('[aria-label="Mais opções"]'); await p.click('dialog >> text=Mover para outro lugar'); await p.click('dialog >> button:text-is("Páginas")'); await p.waitForTimeout(600); ok(/Aluguel/.test(await cruas(D.id)), 'levada para as Páginas, deixa de ser cifrada')
  }
  await t.fim()
})().catch(async e => { console.log('QUEBROU', e.stack.slice(0, 900), globalThis.P && (await P.innerText('body').catch(() => '')).slice(0, 600)); process.exit(1) })

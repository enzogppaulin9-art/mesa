// Planilhas: importar com conferência, editar pelo teclado, desfazer, visões, filtros, fórmula, total e exportar
const { ok, abrir } = require('./base.cjs'), fs = require('fs'), os = require('os'), path = require('path'), F = __dirname + '/../../.fotos/'
const CSV = 'Data;Tipo;Valor;Saldo;Pago\n01/12/2026;Mercado;-150,00;-150,00;sim\n03/12/2026;Salário;2.000,00;1.850,00;sim\n05/12/2026;Aluguel;-900,00;950,00;não\n08/12/2026;Mercado;-120,50;829,50;sim\n20/12/2026;Lazer;-80,00;749,50;não\n'
;(async () => {
  const pc = process.argv[2] !== 'cel', t = await abrir({ semCaderno: true, pc }), p = await t.nova('/mesa/#/importar'), arq = path.join(os.tmpdir(), 'contas-teste.csv')
  fs.writeFileSync(arq, CSV)
  await p.setInputFiles('input[type=file]', arq); await p.waitForSelector('text=é uma soma feita à mão')
  ok(await p.locator('text=somando Valor linha por linha').count(), 'saldo digitado vira conta')
  await p.screenshot({ path: `${F}p-importar-${pc ? 'pc' : 'cel'}.png`, fullPage: true })
  await p.click('text=Importar 5 linhas'); await p.waitForSelector('[role=grid]')
  const cel = (l, c) => p.locator(`[role=grid] [role=row][aria-rowindex="${l + 1}"] [aria-colindex="${c}"]`), txt = async (l, c) => (await cel(l, c).innerText()).trim()
  ok(await txt(5, 4) === 'R$ 749,50', 'saldo calculado', await txt(5, 4))
  if (pc) {
    await cel(1, 3).click(); await p.keyboard.type('-100'); await p.keyboard.press('Enter'); await p.waitForTimeout(150)
    ok(await txt(1, 3) === '-R$ 100,00' && await txt(5, 4) === 'R$ 799,50', 'digitar muda a célula e todos os saldos', [await txt(1, 3), await txt(5, 4)])
    await p.keyboard.press('Control+z'); await p.waitForTimeout(150); ok(await txt(5, 4) === 'R$ 749,50', 'Ctrl+Z desfaz', await txt(5, 4))
    await cel(1, 2).click(); await p.keyboard.press('Shift+ArrowRight'); await p.keyboard.press('Shift+ArrowDown')
    ok(await p.locator('[role=gridcell][aria-selected=true]').count() === 4, 'seleção de 4 células')
    await t.x.grantPermissions(['clipboard-read', 'clipboard-write']); await p.keyboard.press('Control+c'); await cel(5, 2).click(); await p.keyboard.press('Control+v'); await p.waitForTimeout(250)
    ok(await txt(5, 2) === 'Mercado' && await txt(6, 2) === 'Salário' && await txt(6, 3) === 'R$ 2.000,00', 'colar cria a linha que falta', [await txt(5, 2), await txt(6, 2)])
    await p.keyboard.press('Control+z'); await p.waitForTimeout(150); await cel(3, 2).click(); await p.keyboard.press('Delete'); await p.waitForTimeout(100); ok(await txt(3, 2) === '', 'Delete esvazia'); await p.keyboard.press('Control+z'); await p.waitForTimeout(100)
    await cel(3, 3).click(); await p.keyboard.type('abc'); await p.keyboard.press('Enter'); await p.waitForTimeout(100); ok(await p.locator('text=espera um valor em reais').count() && await cel(3, 3).locator('input').count(), 'valor errado avisa e deixa o campo aberto'); await p.keyboard.press('Escape'); await p.waitForTimeout(100); ok(await txt(3, 3) === '-R$ 900,00', 'Esc volta ao valor')
  } else {
    await cel(1, 3).tap(); await cel(1, 3).locator('input').fill('-100'); await p.keyboard.press('Enter'); await p.waitForTimeout(150); ok(await txt(5, 4) === 'R$ 799,50', 'um toque já edita', await txt(5, 4))
    await p.locator('[aria-label="Abrir linha 1"]').tap(); await p.fill('dialog >> #' + await p.locator('dialog input[inputmode=decimal]').first().getAttribute('id'), '-150'); await p.locator('dialog >> button:text-is("Pronto")').tap(); await p.waitForSelector('dialog', { state: 'detached' }); await p.waitForTimeout(150); ok(await txt(5, 4) === 'R$ 749,50', 'ficha da linha grava')
  }
  // Coluna nova com fórmula
  await p.locator('[role=grid]').evaluate(e => { e.scrollLeft = 9999 }); await p.click('[aria-label="Nova coluna"]'); await p.fill('dialog >> label:has-text("Nome") >> input', 'Parte'); await p.selectOption('dialog >> label:has-text("Tipo") >> select', 'formula')
  await p.fill('dialog textarea', '=[Val'); ok(await p.locator('[aria-label="Sugestões"] >> text=Valor').count(), 'sugere a coluna'); await p.click('[aria-label="Sugestões"] >> text=Valor'); await p.keyboard.type(' / 100'); await p.waitForTimeout(100)
  ok(/-1,5 · 20 · -9/.test(await p.locator('dialog').innerText()), 'mostra o resultado enquanto escreve', (await p.locator('dialog').innerText()).slice(0, 300)); await p.screenshot({ path: `${F}p-formula-${pc ? 'pc' : 'cel'}.png` })
  await p.click('dialog >> text=Criar coluna'); await p.waitForSelector('dialog', { state: 'detached' }); ok(await txt(2, 6) === '20', 'coluna de fórmula', await txt(2, 6))
  // Trocar o nome não quebra a conta
  await p.locator('[role=columnheader] >> text=Valor').click(); await p.fill('dialog >> label:has-text("Nome") >> input', 'Quantia'); await p.click('dialog >> button:text-is("Guardar")'); await p.waitForSelector('dialog', { state: 'detached' }); ok(await txt(2, 6) === '20', 'trocar o nome da coluna não quebra a fórmula')
  // Total
  await p.click('button:has-text("Opções")'); await p.click('text=Linha de total'); await p.click('dialog >> text=Nada').catch(() => {}); await p.waitForTimeout(200)
  // Duas colunas escondidas em seguida, sem esperar a gravação: as duas valem
  await p.click('button:has-text("Opções")'); await p.waitForSelector('dialog >> [aria-label^="Esconder"]'); const olhos = r => p.evaluate(async r => { const L = [...document.querySelectorAll(`dialog [aria-label^="${r}"]`)].slice(-2); for (const x of L) { x.click(); await new Promise(k => setTimeout(k)) } return L.length }, r), cols = () => p.locator('[role=columnheader]').count(), n0 = await cols()
  await olhos('Esconder'); await p.waitForTimeout(400); const n1 = await cols(); await olhos('Mostrar'); await p.waitForTimeout(400); ok(n1 === n0 - 2 && await cols() === n0, 'duas colunas escondidas de uma vez', [n0, n1, await cols()]); await p.click('dialog >> [aria-label=Fechar]')
  // Filtro com E e OU
  await p.click('button:has-text("Filtrar")'); await p.click('dialog >> text=Regra'); await p.selectOption('[aria-label=Coluna]', { label: 'Quantia' }); await p.selectOption('[aria-label="Condição"]', 'menor'); await p.fill('dialog >> [aria-label=Valor]', '-100'); await p.keyboard.press('Enter'); await p.waitForTimeout(200); await p.click('dialog >> button:text-is("Pronto")')
  ok(await p.locator('text=3 de 5 linhas').count(), 'filtro: 3 de 5', await p.locator('main [role=status]').last().innerText())
  await p.click('button:has-text("Ordenar")'); await p.click('dialog >> button:has-text("Coluna")'); await p.selectOption('[aria-label="Ordenar por"]', { label: 'Quantia' }); await p.click('dialog >> button:text-is("Pronto")'); await p.waitForTimeout(150); ok(await txt(1, 3) === '-R$ 900,00', 'ordem pelo valor', await txt(1, 3))
  await p.screenshot({ path: `${F}p-tabela-${pc ? 'pc' : 'cel'}.png` })
  // Outras visões, com as linhas todas
  for (const [n, sel] of [['Calendário', 'text=Dezembro de 2026'], ['Galeria', 'button:has-text("Quantia")'], ['Gráfico', 'svg[role=img]'], ['Quadro', 'section[aria-label]']]) {
    if (n === 'Calendário') { await p.locator('[role=tab]:has-text("Calendário")').click() } else { await p.click('[aria-label="Nova visão"]'); await p.click(`dialog >> button:has-text("${n}")`) }
    await p.waitForSelector(sel, { timeout: 4000 }).then(() => ok(true, 'visão ' + n), e => ok(false, 'visão ' + n, e.message.slice(0, 80))); await p.waitForTimeout(200); await p.screenshot({ path: `${F}p-${n}-${pc ? 'pc' : 'cel'}.png`, fullPage: true })
  }
  // Exportar e trazer de volta
  await p.locator('[role=tab]:has-text("Tabela")').click(); await p.click('[aria-label="Mais opções"]'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('text=Baixar esta visão em Excel')]); const x = path.join(os.tmpdir(), 'volta-teste.xlsx'); await d.saveAs(x)
  await p.click('[aria-label="Mais opções"]'); await p.click('text=Trazer linhas de um arquivo'); await p.setInputFiles('input[type=file]', x); await p.waitForSelector('text=Nada novo para trazer'); ok(true, 'o arquivo exportado volta igual: nenhuma linha nova')
  const sobra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sobra <= 0, 'nada sobra para o lado', sobra)
  await p.goto(t.O + '/mesa/#/paginas'); await p.waitForSelector('main >> text=contas-teste'); await p.screenshot({ path: `${F}p-paginas-${pc ? 'pc' : 'cel'}.png` })
  await t.fim()
})().catch(e => { console.log('QUEBROU', e.stack.slice(0, 900)); process.exit(1) })

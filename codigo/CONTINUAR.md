# Para continuar a Mesa

Leia isto antes de mexer. Não há dados pessoais aqui, porque o repositório é público.

## Regras do projeto
- Uma fase por vez. A próxima só começa com a aprovação do dono do app.
- Tudo funciona sem internet. Sem serviço pago e sem API paga de IA.
- Não repetir o que o Caderno já faz (notas de aula, cartões, revisões, provas, agenda). A Mesa só lê o resumo dele, pelo banco `elo`.
- Português simples nas telas. Datas dd/mm/aaaa, dinheiro em centavos inteiros, o dia vira às 4h.
- Toda escrita passa por `src/dados/gravar.ts`, que confere com Zod, grava, põe na fila e devolve o desfazer.
- Mudança de formato do banco é sempre uma `version()` nova no Dexie, nunca edição de uma antiga.

## Montar, testar e pôr no ar
1. `npx tsc --noEmit`, `npx vitest run`, `VERSAO="dd/mm/aaaa às hh:mm" npx vite build`.
2. Testes de tela em `testes/telas` (elo, copia, dia, ver, peso, antigo, robo N), até 4 ao mesmo tempo, com `CADERNO` apontando para o pacote do Caderno. O robô tem de informar toques certeiros.
3. Copiar `dist/` para a raiz do repositório (trocando a pasta `assets`) e o código para `codigo/`. Enviar para `main`; o GitHub Pages leva até uns 2 minutos.
4. Comparar cada arquivo no ar com o testado. Para testar sem internet, esperar `navigator.serviceWorker.ready` nos dois apps antes de cortar a rede.

## Fase 1: pronta e no ar
Hoje, Tarefas, Entrada, captura, busca, backup, lixeira, temas e o Caderno por dentro.

## Fase 2: pronta
**Tela cheia.** `display_override: ["fullscreen","standalone"]`. No Android em tela cheia a janela não encolhe com o teclado: `src/app/teclado.ts` mede a altura (VirtualKeyboard, ou a diferença do `visualViewport`) e grava em `--teclado`; diálogos, editor, menus e a moldura do Caderno sobem junto. Aparelho que não informa a altura: em Ajustes, a pessoa liga "Reservar espaço para ele". Só o aparelho de verdade confirma; se der problema, trocar para `standalone`.

**Banco, versão 2.** `paginas`, `bases`, `linhas` (relógio por célula), `visoes`, `anexos`, `arquivos` (o blob). A página de uma planilha e a base têm o mesmo id. O .zip do backup leva páginas em .md, planilhas em .csv, anexos e `mesa.json`.

**Páginas** (`src/modulos/paginas`): árvore sem limite, favoritas, etiquetas, modelos, lixeira com as páginas de dentro. Editor BlockNote 0.59 (versão fixada), carregado à parte; as listas de emoji ficam de fora no `vite.config.ts`. As cores dele são as variáveis `--bn-*` em `estilo.css`. `[[` liga páginas e a citada mostra quem a cita.

**Planilhas** (`src/modulos/planilhas`): colunas com tipo, grade virtualizada própria (linhas de 44 px), visões tabela, quadro, calendário, galeria e gráfico, filtros E/OU, várias ordens, total, desfazer com Ctrl+Z. "Mostrar as linhas do dia no Hoje" grava `bases.hoje`.

**Fórmulas** (`src/motor/formula.ts` e `base.ts`): próprias, por coluna, guardadas com o id da coluna (`[[id]]` ou `[[planilha.id]]`), nomes em português na tela. Inclui SOMASES, CONT.SES, PROCX, ACUMULADO e resumo de relação.

**Importar** (`src/planilha/importa.ts`): acha as tabelas de cada aba, títulos no meio viram grupos, linha de total vira total, lista de validação vira escolha, fórmula repetida vira fórmula da coluna, saldo digitado vira ACUMULADO. A tela compara cada conta com o valor do arquivo antes de guardar.

**Testes de tela desta fase:** `planilha pc|cel`, `paginas pc|cel`, `fase2 velha|dia|backup|peso` (`velha` precisa de `MESA_ANTIGA` com a versão anterior montada), `ver2 mini|tab|deitado|cel`, `cheia` e `cheia reserva`, `comprido`, `robo N paginas`.

**Receber dados sem arquivo.** `#/receber/MESA1.<json do backup comprimido, em base64url>` abre a tela Receber, que mostra o que chegou e junta (`src/dados/recado.ts`). O mesmo texto entra por Páginas, Importar, Colar. Se quem abre o link ainda está na versão antiga, o `sw.js` novo entra na hora e a página recarrega sozinha. Versão nova já baixada entra ao abrir o app ou ao voltar para ele, se não houver diálogo aberto nem texto pela metade. Testes: `receber link` (com `MESA_ANTIGA`) e `receber colar`.

## Fase 3: pronta e no ar
Cada módulo é um grupo de planilhas prontas, com ids fixos (`m-...`), mais uma tela própria. Assim filtros, gráficos, exportação e backup já valem para todos.
- `src/modulos/nucleo`: `sementes.ts` (planilhas, colunas e linhas de partida), `modulo.ts` (cria o que falta, lê as linhas, guarda os ajustes na tabela `ajustes`, que vai no backup). Página com o campo `modulo` não aparece na árvore; coluna de partida não pode ser apagada nem mudar de tipo.
- Navegação do celular: Hoje, Tarefas, Faculdade, Páginas e Mais (Entrada, módulos, Lixeira, Ajustes).
- Treino: semana planejada, Dia B nunca no dia de corrida (avisa e oferece o dia livre mais próximo), modo de executar com última marca e descanso pelo relógio, subida de nível, corrida com ritmo, evolução.
- Músicas: nível (Bronze a Diamante) e base harmônica (BH1 a BH4) são duas escalas separadas. Sorteio de sessão, há mais tempo sem tocar.
- Dinheiro: valor com sinal (saída negativa), mês, categorias, captura vai direto para lá.
- Foco: cronômetro por matéria do Caderno. Atendimentos: desligados até ativar em Ajustes; receber lança em Dinheiro. PIN esconde Dinheiro e Atendimentos (`src/app/tranca.ts`; não cifra os dados).
- Telas e lógica ficam em arquivos separados: `modulo.ts`, `plano.ts`, `contas.ts`, `lista.ts` e `agenda.ts` não importam React, para os testes de regra rodarem sem navegador; os ganchos estão em `nucleo/ganchos.ts`.
- Linhas com id fixo evitam repetição: `tr-<dia>-<tipo>` (treino planejado), `co-<treino>` (corrida), `se-<treino>-<exercício>-<n>` (série), `at-<atendimento>` (recebimento em Dinheiro), `de-<entrada>` (gasto antigo que veio da Entrada).
- Testes de tela: `modulos.cjs <treino|dinheiro|musicas|foco|atende|pin> [pc]`, `modver.cjs <mini|cel|tab|pc>` (um ano de dados, palavras enormes, sem internet) e `robo.cjs <n> modulos`.
- Troca de versão: `testes/telas/troca.cjs`. No serviço (`sw.js`), `client.url` é o endereço de quando a página abriu, não o atual; por isso a página é que decide se está livre (`livre()` em `aparelho.ts`) e manda `ja`.
- Não feito de propósito: as horas de foco por matéria aparecem só na Mesa; mostrar no Caderno pede mudança nele.

## Fase 4: pronta e no ar
Três módulos a mais, no mesmo molde da fase 3: `habitos`, `metas` e `semana`. Sem versão nova do banco; o backup passou para `VERSAO = 4`.
- Hábitos (`habitos/contas.ts`): todo dia, dias certos ou N vezes por semana, com quantidade opcional. `auto` marca sozinho a partir de treino, corrida, foco, música ou Caderno; o que se marca à mão fica em `m-marcas` com id `hb-<hábito>-<aaaammdd>`. Descanso planejado (`m-folgas`) e pausa tiram o dia da conta: não somam nem quebram a sequência. O dia de hoje ainda não feito não quebra.
- Metas (`metas/medidas.ts`): cascata pela coluna `mae` (ano, trimestre, mês, semana). `medida` diz de onde vem o valor; `detalhe` é um JSON com os filtros. Nada é copiado: o andamento é calculado na hora. Só as medidas que são uma fotografia (músicas, média ou parte de planilha) guardam um ponto por dia em `m-progresso`, para ter história. `repete` recomeça a cada período; essa não se conclui, só fica "batida". Parada = mais de 14 dias sem andar. `palpite()` tira medida, alvo e prazo do nome escrito.
- Semana (`semana/contas.ts`): segunda a domingo. Revisão em 5 passos no endereço `#/semana/rever-<segunda>/<passo>`, guardada sozinha em `m-semanas` (`sem-<aaaammdd>`); prioridades viram tarefas `sem-<aaaammdd>-<n>`. O convite aparece no Hoje de sábado a terça. Os gráficos são tirados dos registros dos módulos.
- Dinheiro atrás do PIN some também das metas, da busca, da revisão e dos gráficos. Por isso `m-semanas` não guarda valores em dinheiro.
- O Caderno passou a mandar `estudo: {dia: [respostas, minutos]}` no resumo (`js/elo.js`), dos últimos 400 dias. Versão mais antiga dele não manda, e a Mesa segue sem isso.
- `useFolhas` (`nucleo/ganchos.ts`) lê várias planilhas de uma vez; planilha que ainda não existe vale como vazia.
- Testes: `testes/metas.test.ts`, `testes/semana.test.ts`, `fase4.cjs <habitos|metas|semana|pin|elo> [pc]`, `ver4.cjs <mini|cel|tab|pc>`. No celular simulado, conteúdo largo demais aumenta o `innerWidth`; para medir sobra, comparar com `screen.width`.

## Fases seguintes, só com aprovação
5. Sincronização entre aparelhos, com tela de conflitos.

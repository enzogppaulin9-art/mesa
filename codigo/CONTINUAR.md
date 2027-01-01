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
- Navegação do celular: Hoje, Painel, Faculdade, Páginas e Mais (Entrada, os outros módulos, Lixeira, Ajustes). Veja "Hoje e Painel".
- Treino: semana planejada, Dia B nunca no dia de corrida (avisa e oferece o dia livre mais próximo), modo de executar com última marca e descanso pelo relógio, subida de nível, corrida com ritmo, evolução.
- Músicas: nível (Bronze a Diamante) e base harmônica (BH1 a BH4) são duas escalas separadas. Sorteio de sessão, há mais tempo sem tocar.
- Dinheiro: valor com sinal (saída negativa), mês, categorias, captura vai direto para lá.
- Foco: cronômetro por matéria do Caderno. Atendimentos: desligados até ativar em Ajustes; receber lança em Dinheiro. PIN esconde Dinheiro, Atendimentos e Psicóloga (`src/app/tranca.ts`).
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

## Fase 5: pronta e no ar
Celular, tablet e computador iguais, sem conta nova. Banco na versão 4 (`conflitos`, `pedidos`); backup em `VERSAO = 5`.
- Servidor: `servidor/mesa.sql`, um esquema `mesa` no mesmo projeto Supabase do Caderno. A única porta é `public.mesa(s, f, a)`; pedidos e respostas são texto (`CAD1|...|FIM`). O servidor só vê nomes embaralhados e textos cifrados. Criar a cópia (`liga`) exige a chave do Caderno.
- Chave: o Caderno deixa em `elo` (`caderno/ponte`) o destino e uma chave própria da Mesa, `sha256('mesa:' + chave dele)`. Aparelhos com o mesmo Caderno chegam à mesma chave; sem o Caderno, pelo link `#/ligar/<código>`. A chave nunca aparece no repositório, em aviso ou em registro.
- `src/sync/`: `SyncAdapter.ts` (interface), `supabase.ts` (a conversa), `cifra.ts` (AES-GCM, igual ao `Ponte` do Caderno), `junta.ts` (junção pura, sem banco), `aplica.ts` (junção no banco), `volta.ts` (uma volta: ler, juntar, mandar, arquivos), `estado.ts` (quando sincronizar e o que as telas mostram), `sementes.ts`.
- Junção: por campo, pela marca de tempo `r`; textos de página, colunas, etiquetas e ajustes em 3 vias. Mesmo campo mudado nos dois: vale o mais novo e o outro vai para `conflitos` (`#/conflitos`). Mesmo trecho de página: ficam as duas versões. Excluir contra mudar: volta da lixeira. O que vem pronto com o app tem relógio `0` e não vence nada.
- Envio só vale sobre a versão que o aparelho já leu; se outro mandou antes, junta e tenta de novo. Arquivos até 5 MB viajam; os maiores ficam no aparelho e no backup.
- PIN (`app/tranca.ts`, `dados/cofre.ts`): cifra célula por célula as planilhas de Dinheiro e Atendimentos. O PIN só embrulha uma chave sorteada (`ajustes/cofre`), por isso trocar o PIN não regrava nada. A camada no Dexie abre ao ler e fecha ao gravar; `crua(tx)` pula essa camada. PIN criado na fase 4 continua só escondendo, até a pessoa tocar em "Cifrar agora". Sem PIN e sem o código não há como abrir. O código desliga o PIN.
- Pedidos ao Claude (`modulos/claude`): sem API paga. O pedido viaja cifrado; o caderno online (`PedMesa`, em `js/notas.js` do Caderno) chama o Claude na conta da própria pessoa e devolve. Dinheiro, clientes e atendimentos nunca vão. Nada muda sem a pessoa aceitar.
- Editor: antes de juntar, guarda o que foi digitado e espera a pessoa parar; a página aberta recebe a mudança sem perder o cursor.
- Testes: `testes/sync.test.ts` (vários aparelhos sorteando mudanças), `testes/cofre.test.ts`, `testes/telas/sync.cjs <ligar|conflito|pin|pedido>` (precisa de um Postgres local com as funções do Caderno e `servidor/mesa.sql`; ver `testes/telas/servidor.cjs`), `testes/telas/fase5.cjs <velha|senha>` (`MESA_ANTIGA` = montagem da fase 4).

As cinco fases do plano estão prontas.

## Hoje e Painel: prontos (pedido depois das cinco fases)
Ele pediu as tarefas e uma agenda parecida com a do Google na primeira aba e, na segunda, quatro blocos menores (treino, músicas, dinheiro e hábitos, este depois trocado por Psicóloga) com as planilhas à vista logo abaixo, tudo proporcionalmente menor no celular.
- **Hoje** (`src/modulos/hoje`): no celular, a ordem é agenda, tarefas (a lista inteira) e o resto. A tela `#/tarefas` continua existindo, mas fora do menu.
- **Agenda** (`src/modulos/agenda`): `eventos.ts` junta aulas do Google Agenda (vindas do Caderno), provas, tarefas, treinos e atendimentos; o dia vai da meia-noite à meia-noite. `ladoALado` divide a largura entre os que batem. Dia e semana; tocar em um horário vazio cria uma tarefa. A Mesa só lê o Google Agenda. O resumo do Caderno traz `agenda: {em, de, ate}`, e o rodapé diz até onde foi lido.
- **Painel** (`src/modulos/painel`): `grupos.ts` faz um quadro por arquivo importado (página com planilhas dentro), com uma aba por planilha; abre na que tem as linhas do dia. A grade é a mesma da planilha, com `mini` (altura e `zoom` do CSS só na caixa que rola: as janelas ficam em tamanho normal). O que aparece, a ordem, a altura e a letra ficam em `ajustes.painel` e viajam entre os aparelhos; a aba aberta fica só no aparelho.
- No quadro, a planilha abre no dia de hoje, também quando está agrupada (`mini.dia`, `deHoje` em `planilhas/largura.ts`); se o cronograma já acabou, abre no último dia. As colunas ficam do tamanho do conteúdo (`justa`), a de texto usa o espaço que sobra (`queCresce`) e a que só repete o título do grupo não aparece (`repetidas` em `painel/grupos.ts`, com até 5% de exceções).
- Título de dia em que a pessoa também marcou o status ("SEXTA · 11/12" com "Feito" ao lado) entra como título na importação, com a marca no fim do nome. Quem importou antes disso fica como está: `restaurar` no modo juntar mantém o que é mais novo no aparelho.
- Listas de ligar e desligar gravadas inteiras (filtro, ordem, colunas escondidas, gráfico, quadros do Painel) usam `useJa` (`src/app/ja.ts`): a escolha vale na hora, e a próxima parte dela. Sem isso, dois toques rápidos partiam do mesmo estado e o segundo apagava o primeiro.
- Nos testes de celular, medir a sobra contra `screen.width`: o conteúdo largo aumenta o `innerWidth` e esconde o erro. `testes/telas/comprido2.cjs` enche todos os módulos de palavras enormes.
- Os quatro blocos ficam em `painel/Quadros.tsx`: 2 por 2 no celular, um ao lado do outro na tela larga. O ícone some quando o bloco fica estreito, para o nome não ser cortado. Com o PIN fechado, o de dinheiro só mostra o cadeado.
- Testes: `testes/agenda.test.ts` e `testes/telas/painel.cjs` (cel, tab, pc).

## Planilhas dentro de Dinheiro e de Músicas: prontas
- Uma planilha da pessoa entra em um módulo pelo campo `modulo` da página (`COM_PLANILHAS` em `nucleo/sementes.ts` diz quais aceitam). Ela sai da árvore das Páginas e aparece em `#/dinheiro/planilhas` ou `#/musicas/planilhas` (`nucleo/DoModulo.tsx`), nos mesmos quadros do Painel (`painel/Quadro.tsx`). No Painel, só se a pessoa pedir; a que já estava lá continua.
- Três entradas em `#/importar/no-<modulo>`: arquivo baixado, uma que já está na Mesa e o Google Drive. A Mesa não fala com o Google: o botão abre o caderno online em `#mesa-planilha-<modulo>`, ele lê o arquivo do Drive (`ParaMesa`, em js/planilha.js de lá), tira o que a Mesa não usa e devolve um link `#/importar/XLS1.<texto>` (`dados/recado.ts`, `lerPartes` em `planilha/xlsx.ts`). A planilha sai do endereço na hora e fica em `sessionStorage` até ser guardada, para não se perder se a página recarregar.
- `App.tsx` usa a mesma `key` para `#/importar` e para o link: sem isso, qualquer redesenho (o PIN, por exemplo) recriava a tela e a planilha sumia.
- **PIN**: as linhas de uma planilha em Dinheiro são cifradas como os lançamentos (`poeProtegidas` em `dados/cofre.ts`, `arruma` em `app/tranca.ts`). Quem sai do módulo é aberta de novo; se sair com o PIN fechado (de outro aparelho), abre quando ele entrar. Importar para um módulo fechado pede o PIN antes.
- Testes: `testes/cofre.test.ts`, `testes/importa.test.ts` e `testes/telas/modplan.cjs` (arquivo, link, pin). O Chromium de teste não abre arquivo com acento no caminho: mandar o conteúdo direto.

## Altura das planilhas, exclusão, Hábitos no Hoje e Psicóloga: prontos
- **Altura**: `planilhas/useParada.ts` guarda, por planilha e visão, a linha do alto (e quanto dela já subiu) em `localStorage['rola-…']`. O quadro e a tela cheia dividem a marca. Quem nunca rolou continua abrindo em hoje; "Ir para hoje" apaga a marca. Durante uma procura nada se guarda. `app/rolagem.ts` faz o mesmo com a página do Painel e das planilhas de Dinheiro e Músicas; tocar na aba em que já se está leva ao alto. Fica só no aparelho, fora da sincronização.
- **Excluir**: `excluirPlanilhas` (`dados/lixeira.ts`) leva a aba, as notas dela e, junto com a última aba, a página que só existia para juntar as abas. O que a pessoa escreveu ou pôs ali fica. O quadro oferece excluir uma aba ou todas; na tela cheia, excluir volta para as planilhas do módulo.
- **Hábitos** (`habitos/DeHoje.tsx`): quadro largo no Hoje, com quantos já foram e a barra. Saiu do Painel; a tela completa continua em `#/habitos`.
- **Psicóloga** (`src/modulos/psicologa`): `m-reflexoes` (reflexão ou sessão), `m-blocos` (texto, título, tópicos, "levar" e "falado"; sem reflexão, é recordação ou assunto solto) e `m-topicos`. `contas.ts` só tem funções puras. As linhas são lidas cruas (`useMotor(base).p.linhas`): com `useLinhas`, um texto que começa com "=" viraria conta. `useEscrito` guarda 0,7 s depois da última letra, ao sair do campo, da tela e do app; `limpar` tira o que ficou vazio.
- Privacidade da Psicóloga: entra no PIN (cifrada no aparelho, no backup e no servidor), nunca vai em pedido ao Claude, não aparece na busca geral, nem na lista de planilhas das metas, e o quadro do Painel só mostra datas e quantidades.
- Testes: `testes/psicologa.test.ts`, `psi.cjs <escrever|topicos|sessoes|pin> [pc]`, `psiver.cjs <mini|a|cel|tab|deitado|pc>`, `rola.cjs <altura|apaga> [pc]`.

## Escolher a planilha de um gasto ou recebimento: pronto
Ele pediu para anotar "gasto de 30 reais uber", escolher qualquer planilha e a linha já entrar escrita, negativa no gasto e positiva no recebimento.
- **Regras** (`dinheiro/destino.ts`, sem tela e sem banco): `palpite` acha as colunas pelo nome e pelo tipo; `colunasDe` põe por cima o que a pessoa mudou; `celulasPara` monta a linha (cria a coluna Valor, ou uma opção, quando falta); `comSinal` decide o sinal de menos; `ondeEntra` escolhe a altura: depois da última linha preenchida, no alto quando as mais novas ficam em cima, ou junto do mesmo dia, mês ou assunto na planilha separada por títulos. Uma linha vazia nunca é reaproveitada, porque outro aparelho pode estar escrevendo nela.
- **Guardar** (`dinheiro/lancarEm.ts`): um `gravar` só, com a linha, a coluna nova e, se ela pediu, a cópia em Lançamentos. Uma planilha pedida que sumiu dá erro; a "de sempre" que sumiu volta a ser Lançamentos.
- **Tela** (`dinheiro/Destino.tsx`): `useDestino` e `Destino` servem ao `Lancar` e à captura; `lancar` mostra o aviso com "Ver" e "Desfazer" (`ver`, em `app/avisos.tsx`). O evento `mesa-entrou` faz a grade que estiver na tela rolar até a linha.
- Entradas: Lançar em Dinheiro e no Painel, a captura, o pé dos quadros de Dinheiro, as opções de qualquer outro quadro e o menu da tela cheia (`em` já traz a planilha).
- Fica em `ajustes.lancar`: `{padrao, P: {[planilha]: {c: colunas, mais, junto}}}`. Por padrão o valor entra só na planilha escolhida; `junto` conta também em Lançamentos, que é de onde saem o mês, a semana e as metas.
- Com o PIN fechado, a captura não mostra nome nem colunas de planilha de Dinheiro, e o aviso só diz "Dinheiro".
- Testes: `testes/destino.test.ts` e `testes/telas/lanca.cjs <escolhe|outras|frase|pin> [pc|320]`.

## Visual: pronto
Ele pediu um visual parecido com o de um app de nutrição que mandou em um print: fundo ilustrado que some em verde escuro, cartões de vidro, um número grande no alto com a barra, botões redondos e menu flutuante. A imagem do print é de outro app e serviu só de referência; a cena daqui é própria (`arte-fonte/`).
- Cena em `src/arte` (manhã no tema claro, tarde no escuro; em pé, deitada e turva), posta por `app/Cena.tsx`. A versão nítida some ao rolar a tela; nas telas de escrever e nas planilhas fica só a turva (`calma`). Com mais contraste pedido no aparelho, não há imagem.
- Peças em `estilo.css`: `.vidro` (cartão), `.leve` (controle sobre vidro), `.barra` (menu do celular), `.sobre-cena` (sombra do texto solto na cena). Vidro dentro de vidro perde o desfoque. Janelas são opacas, e a grade também: as partes presas dela não podem ser transparentes.
- `ui/ui.tsx`: `Destaque` (número grande com barra), `Medida` (cartão de um número), `CARTAO` e `Lista`.
- O menu flutuante cobre uns 90 px no pé: `main` tem folga embaixo, e a grade desconta 134 px no celular.

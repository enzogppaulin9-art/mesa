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

## Fase 2: aprovada, em construção
**Tela cheia.** Pedido do dono: o app abre em tela cheia. No Android, com `display: fullscreen`, há relatos de que a janela não encolhe quando o teclado abre e ele cobre o campo. Fazer: `display_override: ["fullscreen","standalone"]` e levantar diálogos, editor e a moldura do Caderno pela altura do teclado (VirtualKeyboard API; senão, `innerHeight - visualViewport.height`). Só dá para confirmar em aparelho de verdade; se o teclado cobrir, voltar para `standalone`.

**Banco, versão 2.** Tabelas novas, todas com id, criado, mod, lixo e r:
- `paginas`: nome, pai, ordem, fav, tags, modelo, blocos (JSON do editor), texto (para a busca), liga (ids das páginas citadas), base (quando a página é uma planilha).
- `bases`: nome, colunas [{id, nome, tipo, opções, fórmula, relação, resumo}], sistema.
- `linhas`: base, ordem, v (valores por id de coluna). O relógio `r` é por coluna.
- `visoes`: base, nome, tipo (tabela, quadro, calendário, galeria, gráfico), filtro em árvore E/OU, ordem com várias colunas, ocultas, agrupar por.
- `anexos`: nome, tipo, bytes, blob. Aviso de espaço usado.
`Copia` passa a ter `versao: 2` e continua lendo a 1. O .zip ganha páginas em Markdown, bases em CSV e a pasta de anexos.

**Páginas.** Árvore sem limite na barra lateral, favoritos, tags, modelos. Editor em blocos (BlockNote 0.59, versão fixada, carregado só quando uma página abre): títulos, listas, checklists, avisos, recolhíveis, código, tabela simples, imagem e PDF, menu `/` em português e ligação `[[página]]` com a lista de quem cita. Páginas e linhas entram na busca.

**Planilhas.** Colunas: texto, número, R$, data, caixa, escolha, várias escolhas, link, relação, fórmula, resumo de relação. Grade virtualizada (TanStack Virtual) com teclado e colar em bloco. As primeiras 200 linhas aparecem antes do resto.

**Fórmulas próprias** (`src/motor/formula.ts`, sem biblioteca), por coluna, com nome de coluna e referência a outra base. Precisa de: + - * / ^ & comparações, SUM AVG MIN MAX COUNT COUNTA COUNTIF COUNTIFS SUMIF SUMIFS AVERAGEIF IF IFS IFERROR AND OR NOT CHOOSE ROUND ABS TODAY WEEKDAY DATE DAY MONTH YEAR TEXT, SUMPRODUCT(MAX(...)) como máximo com condição, e soma acumulada para saldo. Nomes em português também valem (SOMA, SE, CONT.SES). Erro mostra o motivo, nunca trava; ciclo é avisado.

**Importar e exportar** .xlsx e .csv com escolha de aba, mapeamento de colunas e prévia. Foto automática antes, para desfazer. Reconhecer: fórmula que se repete pela coluna vira fórmula da coluna, inclusive com referência a outra aba; linha mesclada de título do dia não vira linha; lista de validação vira escolha; várias tabelas pequenas na mesma aba viram tabelas separadas, com aviso do que não coube. Conferir cada resultado contra o valor que a planilha original mostrava.

**Ordem:** 1) tela cheia; 2) banco, cópia e lixeira; 3) fórmulas e filtros com testes; 4) grade e visões; 5) importar e exportar; 6) páginas e editor; 7) busca, backup, testes de tela, peso com 10 mil linhas; 8) pôr no ar e conferir.

## Fases seguintes, só com aprovação
3. Treino e corrida, músicas, dinheiro, foco, atendimentos (desligados até ativar). Em músicas, o nível (Bronze a Diamante) e a base harmônica (BH1 a BH4) são duas escalas separadas.
4. Metas, hábitos, gráficos e revisão da semana.
5. Sincronização entre aparelhos, com tela de conflitos.

# Mesa

Aplicativo de organização pessoal que funciona sem internet. Tarefas, páginas, planilhas com fórmulas, treino, músicas, dinheiro, foco, hábitos, metas, revisão da semana, reflexões, atendimentos, captura rápida, busca e backup, com o Caderno, o app de estudos que mora ao lado, aberto dentro dele.

Este repositório tem só o aplicativo, vazio. O que cada pessoa escreve fica no navegador dela e nunca é enviado para cá.

A sincronização entre aparelhos é opcional e desligada de fábrica. Ela usa um projeto Supabase da própria pessoa (`codigo/servidor/mesa.sql`), que só guarda textos cifrados: a chave existe apenas nos aparelhos.

- Na raiz: o aplicativo pronto, servido pelo GitHub Pages.
- Em `codigo/`: o código-fonte (React, TypeScript, Dexie, Tailwind).

## Mexer no código

```
cd codigo
npm install
npm test          # regras: datas, dinheiro, captura, repetição, busca, fórmulas, filtros, importação, backup, sincronização, PIN
npm run dev
npm run build     # monta em codigo/dist, que vai para a raiz
```

Os testes de tela ficam em `codigo/testes/telas` e usam o Playwright. Eles esperam o app montado em `dist` e o pacote do Caderno na pasta indicada em `CADERNO`.

## Como está organizado

- `src/dados`: banco no aparelho. Toda escrita passa por `gravar.ts`, que confere os dados, permite desfazer e registra o que falta enviar.
- `src/motor`: regras puras, sem tela (entender a frase digitada, repetição, busca).
- `src/planilha`: ler e escrever .xlsx e .csv, e entender o que há em cada aba.
- `src/elo`: a ligação com o Caderno. A Mesa só lê o resumo que ele deixa; nunca escreve no banco dele.
- `src/modulos`: as telas. Treino, músicas, dinheiro, foco, hábitos, metas, semana, psicóloga e atendimentos são planilhas prontas (`nucleo/sementes.ts`) com uma tela própria por cima.
- `src/modulos/dinheiro/destino.ts`: as regras para um gasto ou recebimento entrar em qualquer planilha (colunas, sinal e altura).
- `src/app`: a casca (navegação, tema, instalação, atualização).

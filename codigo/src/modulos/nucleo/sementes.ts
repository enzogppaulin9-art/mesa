import type { Coluna, Modulo, Tipo, Valor, Visao } from '../../dados/esquema'

/* As planilhas prontas dos módulos. Os ids são fixos: as telas usam eles, e dois aparelhos criam a mesma planilha.
   Coluna nova pode entrar no fim da lista a qualquer momento; `garantir` acrescenta em quem já usa. */
export interface Semente {
  id: string
  modulo: Modulo
  nome: string
  colunas: Coluna[]
  visoes: (Pick<Visao, 'nome' | 'jeito'> & Partial<Visao>)[]
  linhas?: Record<string, Valor>[]
}
/** Módulos em que cabem também as planilhas da própria pessoa */
export const COM_PLANILHAS: Modulo[] = ['dinheiro', 'musicas']
const col = (id: string, nome: string, tipo: Tipo, x: Partial<Coluna> = {}): Coluna => ({ id, nome, tipo, ...x })
const ops = (L: [string, string, number][]) => ({ opcoes: L.map(([id, nome, cor]) => ({ id, nome, cor })) })

export const DIAS_TREINO: [string, string, number][] = [
  ['a', 'Dia A', 0],
  ['b', 'Dia B', 1],
  ['c', 'Dia C', 6],
  ['corrida', 'Corrida', 2],
  ['outro', 'Outro', 4],
]
export const NIVEIS: [string, string, number][] = [
  ['bronze', 'Bronze', 2],
  ['prata', 'Prata', 4],
  ['ouro', 'Ouro', 5],
  ['diamante', 'Diamante', 6],
]
export const BHS: [string, string, number][] = [
  ['bh1', 'BH1', 1],
  ['bh2', 'BH2', 0],
  ['bh3', 'BH3', 3],
  ['bh4', 'BH4', 7],
]
const FALTA: [string, string, number][] = [
  ['falta', 'Falta', 7],
  ['metade', 'Metade', 5],
  ['pronto', 'Pronto', 1],
]
const FORMA: [string, string, number][] = [
  ['pix', 'Pix', 1],
  ['cartao', 'Cartão', 0],
  ['dinheiro', 'Dinheiro', 5],
]
export const CATEGORIAS: [string, string, number][] = [
  ['alimentacao', 'Alimentação', 2],
  ['transporte', 'Transporte', 0],
  ['casa', 'Casa', 6],
  ['faculdade', 'Faculdade', 4],
  ['saude', 'Saúde', 1],
  ['lazer', 'Lazer', 3],
  ['compras', 'Compras', 5],
  ['assinaturas', 'Assinaturas', 7],
  ['trabalho', 'Trabalho', 1],
  ['atendimentos', 'Atendimentos', 3],
  ['outros', 'Outros', 4],
]

// Nome, conta em segundos?, quanto, cada lado?, séries, descanso, níveis
type Ex = [string, 'reps' | 'seg', number, boolean?, number?, number?, string?]
const AQ: Record<string, Ex[]> = {
  a: [['Wrist rocks', 'reps', 10], ['Shoulder CARs', 'reps', 5, true], ['Cat-cow', 'reps', 10], ['Rotações torácicas', 'reps', 8, true], ['Scapular push-ups', 'reps', 10], ['Bear crawl', 'seg', 30], ['Crab reach', 'reps', 6, true]],
  b: [['Ankle wall mobility', 'reps', 10, true], ['Hip CARs', 'reps', 5, true], ['90/90 switches', 'reps', 10], ['Deep squat hold', 'seg', 45], ["World's greatest stretch", 'reps', 5, true], ['Lateral ape walks', 'seg', 30], ['Cossack flow', 'reps', 10]],
  c: [['Crab walks', 'seg', 30], ['Bear-to-crab transitions', 'reps', 8]],
}
const TR: Record<string, Ex[]> = {
  a: [['Handstand', 'seg', 30, false, 3, 90, 'Pike hold; Wall handstand'], ['Flexão', 'reps', 8, false, 3, 90, 'Inclinada; Normal; Com déficit; Arqueiro'], ['Pike push-ups', 'reps', 8, false, 3, 90], ['Hollow body hold', 'seg', 30, false, 3, 60]],
  b: [['Bulgarian split squat', 'reps', 8, true, 3, 90], ['Cossack squat', 'reps', 8, true, 3, 90], ['Single-leg glute bridge', 'reps', 10, true, 3, 60], ['Calf raise', 'reps', 15, false, 3, 45], ['Tibialis raise', 'reps', 15, false, 3, 45]],
  c: [['Isometric leg rows', 'seg', 20, true, 3, 60], ['Tucked L-sit', 'seg', 15, false, 3, 90], ['Elbow bridge', 'seg', 30, false, 3, 60], ['Side plank', 'seg', 30, true, 3, 45], ['Prone W-pulls', 'reps', 12, false, 3, 45], ['Reverse tabletop', 'seg', 30, false, 3, 60]],
}
const exercicios = ['a', 'b', 'c'].flatMap(dia =>
  ([['aq', AQ[dia]!], ['tr', TR[dia]!]] as const).flatMap(([bloco, L]) =>
    L.map(([nome, conta, alvo, lados, series = 1, desc = 0, niveis]): Record<string, Valor> => ({ nome, dia, bloco, conta, series, alvo, desc, ...(lados && { lados }), ...(niveis && { niveis, nivel: niveis.split('; ')[0]! }) })),
  ),
)

export const SEMENTES: Semente[] = [
  {
    id: 'm-treinos',
    modulo: 'treino',
    nome: 'Treinos',
    colunas: [
      col('data', 'Data', 'data'),
      col('tipo', 'Treino', 'escolha', ops(DIAS_TREINO)),
      col('estado', 'Situação', 'escolha', ops([['planejado', 'Planejado', 4], ['feito', 'Feito', 1], ['pulado', 'Pulado', 7]])),
      col('min', 'Minutos', 'numero'),
      col('esforco', 'Esforço (1 a 10)', 'numero'),
      col('notas', 'Observações', 'texto', { larg: 260 }),
      col('veio', 'Veio de', 'data'),
    ],
    visoes: [{ nome: 'Tabela', jeito: 'tabela', ordens: [{ col: 'data', desc: true }] }, { nome: 'Calendário', jeito: 'calendario', por: 'data' }],
  },
  {
    id: 'm-corridas',
    modulo: 'treino',
    nome: 'Corridas',
    colunas: [
      col('data', 'Data', 'data'),
      col('km', 'Distância (km)', 'numero', { casas: 2 }),
      col('min', 'Tempo (min)', 'numero', { casas: 2 }),
      col('ritmo', 'Ritmo (min por km)', 'formula', { f: 'SE([[km]]>0;[[min]]/[[km]];"")', fmt: 'numero', casas: 2 }),
      col('esforco', 'Esforço (1 a 10)', 'numero'),
      col('rota', 'Rota', 'texto'),
      col('notas', 'Observações', 'texto', { larg: 260 }),
    ],
    visoes: [
      { nome: 'Tabela', jeito: 'tabela', ordens: [{ col: 'data', desc: true }] },
      { nome: 'Distância', jeito: 'grafico', grafico: { forma: 'barras', x: 'data', y: 'km', op: 'soma' } },
      { nome: 'Ritmo', jeito: 'grafico', grafico: { forma: 'linha', x: 'data', y: 'ritmo', op: 'media' } },
    ],
  },
  {
    id: 'm-exercicios',
    modulo: 'treino',
    nome: 'Exercícios',
    colunas: [
      col('nome', 'Exercício', 'texto', { larg: 220 }),
      col('dia', 'Dia', 'escolha', ops(DIAS_TREINO.slice(0, 3))),
      col('bloco', 'Parte', 'escolha', ops([['aq', 'Aquecimento', 5], ['tr', 'Treino', 0]])),
      col('conta', 'Conta em', 'escolha', ops([['reps', 'Repetições', 0], ['seg', 'Segundos', 2]])),
      col('series', 'Séries', 'numero'),
      col('alvo', 'Alvo', 'numero'),
      col('desc', 'Descanso (s)', 'numero'),
      col('lados', 'Cada lado', 'caixa'),
      col('niveis', 'Níveis, do fácil ao difícil', 'texto', { larg: 260 }),
      col('nivel', 'Nível de agora', 'texto'),
      col('notas', 'Observações', 'texto', { larg: 260 }),
    ],
    visoes: [{ nome: 'Tabela', jeito: 'tabela' }, { nome: 'Por dia', jeito: 'quadro', por: 'dia' }],
    linhas: exercicios,
  },
  {
    id: 'm-series',
    modulo: 'treino',
    nome: 'Séries',
    colunas: [
      col('data', 'Data', 'data'),
      col('ex', 'Exercício', 'relacao', { rel: 'm-exercicios', larg: 220 }),
      col('nivel', 'Nível', 'texto'),
      col('n', 'Série', 'numero'),
      col('valor', 'Marca', 'numero'),
      col('treino', 'Código do treino', 'texto'),
    ],
    visoes: [{ nome: 'Tabela', jeito: 'tabela', ordens: [{ col: 'data', desc: true }], ocultas: ['treino'] }],
  },
  {
    id: 'm-musicas',
    modulo: 'musicas',
    nome: 'Músicas',
    colunas: [
      col('titulo', 'Música', 'texto', { larg: 220 }),
      col('artista', 'Artista', 'texto'),
      col('tom', 'Tom', 'texto', { larg: 90 }),
      col('graus', 'Progressão', 'texto'),
      col('nivel', 'Nível', 'escolha', ops(NIVEIS)),
      col('bh', 'Base harmônica', 'escolha', ops(BHS)),
      col('solo', 'Solo', 'escolha', ops(FALTA)),
      col('ouvido', 'Percepção harmônica', 'escolha', ops(FALTA)),
      col('link', 'Link', 'link'),
      col('ultima', 'Última prática', 'data'),
      col('notas', 'Notas', 'texto', { larg: 260 }),
    ],
    visoes: [{ nome: 'Tabela', jeito: 'tabela' }, { nome: 'Por nível', jeito: 'quadro', por: 'nivel' }, { nome: 'Por base harmônica', jeito: 'quadro', por: 'bh' }],
  },
  {
    id: 'm-praticas',
    modulo: 'musicas',
    nome: 'Práticas',
    colunas: [col('data', 'Data', 'data'), col('musica', 'Música', 'relacao', { rel: 'm-musicas', larg: 220 }), col('como', 'Como foi', 'escolha', ops([['dificil', 'Difícil', 7], ['ok', 'Mais ou menos', 5], ['boa', 'Boa', 1]])), col('notas', 'Notas', 'texto', { larg: 260 })],
    visoes: [{ nome: 'Tabela', jeito: 'tabela', ordens: [{ col: 'data', desc: true }] }, { nome: 'Calendário', jeito: 'calendario', por: 'data' }],
  },
  {
    id: 'm-dinheiro',
    modulo: 'dinheiro',
    nome: 'Dinheiro',
    colunas: [
      col('data', 'Data', 'data'),
      col('descricao', 'Descrição', 'texto', { larg: 240 }),
      col('valor', 'Valor', 'moeda'),
      col('categoria', 'Categoria', 'escolha', ops(CATEGORIAS)),
      col('forma', 'Forma', 'escolha', ops(FORMA)),
    ],
    visoes: [
      { nome: 'Tabela', jeito: 'tabela', ordens: [{ col: 'data', desc: true }] },
      { nome: 'Por categoria', jeito: 'grafico', grafico: { forma: 'barras', x: 'categoria', y: 'valor', op: 'soma' } },
      { nome: 'Calendário', jeito: 'calendario', por: 'data' },
    ],
  },
  {
    id: 'm-focos',
    modulo: 'foco',
    nome: 'Horas de foco',
    colunas: [col('data', 'Data', 'data'), col('hora', 'Começou às', 'texto', { larg: 110 }), col('min', 'Minutos', 'numero'), col('sobre', 'Em quê', 'texto', { larg: 220 }), col('mat', 'Código da matéria', 'texto')],
    visoes: [{ nome: 'Tabela', jeito: 'tabela', ordens: [{ col: 'data', desc: true }], ocultas: ['mat'] }, { nome: 'Por assunto', jeito: 'grafico', grafico: { forma: 'barras', x: 'sobre', y: 'min', op: 'soma' } }],
  },
  {
    id: 'm-habitos',
    modulo: 'habitos',
    nome: 'Hábitos',
    colunas: [
      col('nome', 'Hábito', 'texto', { larg: 220 }),
      col('jeito', 'Quando', 'escolha', ops([['todo', 'Todo dia', 0], ['dias', 'Dias da semana', 4], ['vezes', 'Vezes por semana', 6]])),
      col('dias', 'Dias', 'varias', ops([['d1', 'Seg', 0], ['d2', 'Ter', 0], ['d3', 'Qua', 0], ['d4', 'Qui', 0], ['d5', 'Sex', 0], ['d6', 'Sáb', 4], ['d0', 'Dom', 4]])),
      col('vezes', 'Vezes por semana', 'numero'),
      col('quanto', 'Quanto por dia', 'numero'),
      col('unid', 'Unidade', 'texto'),
      col('auto', 'Marca sozinho por', 'escolha', ops([['treino', 'Treino', 0], ['corrida', 'Corrida', 2], ['foco', 'Foco', 4], ['musica', 'Músicas', 3], ['caderno', 'Caderno', 6]])),
      col('ini', 'Desde', 'data'),
      col('meta', 'Meta', 'relacao', { rel: 'm-metas', larg: 200 }),
      col('notas', 'Observações', 'texto', { larg: 260 }),
    ],
    visoes: [{ nome: 'Tabela', jeito: 'tabela' }],
  },
  {
    id: 'm-marcas',
    modulo: 'habitos',
    nome: 'Dias marcados',
    colunas: [col('data', 'Data', 'data'), col('habito', 'Hábito', 'relacao', { rel: 'm-habitos', larg: 220 }), col('n', 'Quanto', 'numero')],
    visoes: [{ nome: 'Tabela', jeito: 'tabela', ordens: [{ col: 'data', desc: true }] }, { nome: 'Calendário', jeito: 'calendario', por: 'data' }],
  },
  {
    id: 'm-folgas',
    modulo: 'habitos',
    nome: 'Descansos',
    colunas: [col('de', 'De', 'data'), col('ate', 'Até', 'data'), col('habito', 'Só este hábito', 'relacao', { rel: 'm-habitos', larg: 220 }), col('motivo', 'Motivo', 'texto', { larg: 220 })],
    visoes: [{ nome: 'Tabela', jeito: 'tabela', ordens: [{ col: 'de', desc: true }] }],
  },
  {
    id: 'm-metas',
    modulo: 'metas',
    nome: 'Metas',
    colunas: [
      col('nome', 'Meta', 'texto', { larg: 260 }),
      col('alcance', 'Tamanho', 'escolha', ops([['ano', 'Ano', 6], ['trimestre', 'Trimestre', 0], ['mes', 'Mês', 4], ['semana', 'Semana', 1], ['livre', 'Outras datas', 5]])),
      col('mae', 'Faz parte de', 'relacao', { rel: 'm-metas', larg: 220 }),
      col('ini', 'Começo', 'data'),
      col('fim', 'Fim', 'data'),
      col('repete', 'Recomeça sozinha', 'caixa'),
      col('medida', 'Medida', 'escolha', ops([['mao', 'Eu anoto', 4], ['marcos', 'Metas e tarefas ligadas', 0], ['km', 'Km corridos', 2], ['treinos', 'Treinos feitos', 0], ['foco', 'Horas de foco', 4], ['cartoes', 'Cartões revisados', 6], ['musicas', 'Músicas por nível', 3], ['praticas', 'Músicas praticadas', 3], ['sobra', 'Dinheiro que sobra', 1], ['gasto', 'Limite de gasto', 7], ['habito', 'Constância de um hábito', 5], ['planilha', 'Outra planilha', 6]])),
      col('detalhe', 'Código da medida', 'texto'),
      col('alvo', 'Alvo', 'numero'),
      col('unid', 'Unidade', 'texto'),
      col('estado', 'Situação', 'escolha', ops([['ativa', 'Ativa', 0], ['feita', 'Concluída', 1], ['guardada', 'Arquivada', 4]])),
      col('fechada', 'Encerrada em', 'data'),
      col('notas', 'Observações', 'texto', { larg: 260 }),
    ],
    visoes: [{ nome: 'Tabela', jeito: 'tabela', ocultas: ['detalhe'] }, { nome: 'Por situação', jeito: 'quadro', por: 'estado' }, { nome: 'Prazos', jeito: 'calendario', por: 'fim' }],
  },
  {
    id: 'm-progresso',
    modulo: 'metas',
    nome: 'Progresso das metas',
    colunas: [col('data', 'Data', 'data'), col('meta', 'Meta', 'relacao', { rel: 'm-metas', larg: 260 }), col('valor', 'Valor', 'numero'), col('nota', 'Observação', 'texto', { larg: 260 })],
    visoes: [{ nome: 'Tabela', jeito: 'tabela', ordens: [{ col: 'data', desc: true }] }],
  },
  {
    id: 'm-semanas',
    modulo: 'semana',
    nome: 'Revisões da semana',
    colunas: [
      col('data', 'Semana de', 'data'),
      col('feita', 'Revista em', 'data'),
      col('como', 'Como foi', 'escolha', ops([['boa', 'Boa', 1], ['normal', 'Normal', 4], ['dificil', 'Difícil', 7]])),
      col('vitorias', 'Vitórias', 'texto', { larg: 280 }),
      col('reflexao', 'Reflexão', 'texto', { larg: 320 }),
      col('p1', 'Prioridade 1', 'texto', { larg: 200 }),
      col('p2', 'Prioridade 2', 'texto', { larg: 200 }),
      col('p3', 'Prioridade 3', 'texto', { larg: 200 }),
      col('tarefas', 'Tarefas feitas', 'numero'),
      col('treinos', 'Treinos', 'numero'),
      col('km', 'Km', 'numero', { casas: 2 }),
      col('foco', 'Foco (min)', 'numero'),
      col('cartoes', 'Cartões', 'numero'),
      col('habitos', 'Hábitos (%)', 'numero'),
    ],
    visoes: [{ nome: 'Tabela', jeito: 'tabela', ordens: [{ col: 'data', desc: true }] }],
  },
  {
    id: 'm-atendimentos',
    modulo: 'atendimentos',
    nome: 'Atendimentos',
    colunas: [
      col('data', 'Data', 'data'),
      col('hora', 'Hora', 'texto', { larg: 90 }),
      col('cliente', 'Cliente', 'relacao', { rel: 'm-clientes', larg: 200 }),
      col('servicos', 'Serviços', 'relacao', { rel: 'm-servicos', larg: 240 }),
      col('valor', 'Valor', 'moeda'),
      col('estado', 'Situação', 'escolha', ops([['marcado', 'Marcado', 0], ['feito', 'Feito', 1], ['faltou', 'Faltou', 7], ['cancelado', 'Cancelado', 4]])),
      col('forma', 'Forma', 'escolha', ops(FORMA)),
      col('min', 'Duração (min)', 'numero'),
      col('notas', 'Observações', 'texto', { larg: 260 }),
    ],
    visoes: [{ nome: 'Tabela', jeito: 'tabela', ordens: [{ col: 'data', desc: true }] }, { nome: 'Calendário', jeito: 'calendario', por: 'data' }],
  },
  {
    id: 'm-clientes',
    modulo: 'atendimentos',
    nome: 'Clientes',
    colunas: [col('nome', 'Nome', 'texto', { larg: 220 }), col('fone', 'Telefone', 'texto'), col('notas', 'Observações', 'texto', { larg: 260 })],
    visoes: [{ nome: 'Tabela', jeito: 'tabela' }],
  },
  {
    id: 'm-servicos',
    modulo: 'atendimentos',
    nome: 'Serviços',
    colunas: [col('nome', 'Serviço', 'texto', { larg: 220 }), col('min', 'Duração (min)', 'numero'), col('preco', 'Preço', 'moeda')],
    visoes: [{ nome: 'Tabela', jeito: 'tabela' }],
    linhas: [{ nome: 'Design de sobrancelhas' }, { nome: 'Lash lifting' }, { nome: 'Brow lamination' }],
  },
  {
    id: 'm-topicos',
    modulo: 'psicologa',
    nome: 'Tópicos',
    colunas: [col('nome', 'Tópico', 'texto', { larg: 220 }), col('cor', 'Cor', 'numero')],
    visoes: [{ nome: 'Tabela', jeito: 'tabela' }],
  },
  {
    // O nome do tópico é uma linha, e não uma opção de coluna, porque o PIN cifra só as linhas
    id: 'm-reflexoes',
    modulo: 'psicologa',
    nome: 'Reflexões e sessões',
    colunas: [col('nome', 'Título', 'texto', { larg: 260 }), col('data', 'Dia', 'data'), col('tipo', 'O que é', 'escolha', ops([['reflexao', 'Reflexão', 1], ['sessao', 'Sessão', 6]])), col('hora', 'Hora', 'texto')],
    visoes: [{ nome: 'Tabela', jeito: 'tabela' }],
  },
  {
    // Um bloco de uma reflexão ou uma recordação solta: sem `reflexao`, é solta
    id: 'm-blocos',
    modulo: 'psicologa',
    nome: 'Blocos e recordações',
    colunas: [
      col('texto', 'Texto', 'texto', { larg: 360 }),
      col('nome', 'Título', 'texto', { larg: 180 }),
      col('reflexao', 'Reflexão', 'relacao', { rel: 'm-reflexoes' }),
      col('topico', 'Tópicos', 'relacao', { rel: 'm-topicos' }),
      col('quando', 'Quando foi', 'texto'),
      col('data', 'Escrito em', 'data'),
      col('levar', 'Levar para a sessão', 'caixa'),
      col('falado', 'Já falei em', 'data'),
    ],
    visoes: [{ nome: 'Tabela', jeito: 'tabela' }],
  },
]
const FIXAS = new Map(SEMENTES.map(s => [s.id, new Set(s.colunas.map(c => c.id))]))
/** Coluna que uma tela de módulo usa: dá para mudar o nome, mas não o tipo nem apagar */
export const colunaFixa = (base: string, id: string) => !!FIXAS.get(base)?.has(id)

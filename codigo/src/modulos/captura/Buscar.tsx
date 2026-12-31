import { ArrowRight, BookOpen, CircleCheck, FileText, Inbox, Plus, Rows3, SunMoon, Table2 } from 'lucide-react'
import { fechado, useTranca } from '../../app/tranca'
import type { Modulo } from '../../dados/esquema'
import { NOMES_MODULO, useModulos } from '../nucleo/telas'
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useHoje } from '../../app/aparelho'
import { daqui, ir } from '../../app/rota'
import { poeTema, temaVisto } from '../../app/tema'
import { bd } from '../../dados/banco'
import { colTitulo, texto } from '../../motor/base'
import { abre, novaPagina } from '../paginas/arvore'
import { diaRelativo, horaFalada } from '../../dados/datas'
import { reais } from '../../dados/dinheiro'
import type { Tarefa } from '../../dados/esquema'
import { lerNotas, useCaderno } from '../../elo/caderno'
import { achar, indexar, type Achavel, type Indice } from '../../motor/busca'
import { entende } from '../../motor/entende'
import { Ponto } from '../../ui/ui'
import { guardar } from './Captura'

interface Item extends Achavel {
  sub?: string
  icone: ReactNode
  faz: () => void
  peso?: number
}
const IC = { size: 19, 'aria-hidden': true, className: 'flex-none text-ink2' } as const

/** Ctrl+K: acha tarefas, entradas, matérias, notas do Caderno e telas; e guarda o que foi digitado */
const PALAVRAS: Record<Modulo, string> = { treino: 'exercícios corrida calistenia academia', musicas: 'repertório violão guitarra cifra', dinheiro: 'gastos despesas receitas finanças', foco: 'pomodoro cronômetro estudar', habitos: 'rotina sequência constância', metas: 'objetivos alvo ano trimestre mês', semana: 'revisão semanal gráficos números estatísticas', atendimentos: 'clientes agenda serviços horários', psicologa: 'terapia sessão reflexões recordações' }
// Linhas que são só registro, sem um nome que alguém procuraria
const SEM_LINHA = new Set(['m-treinos', 'm-series', 'm-corridas', 'm-praticas', 'm-focos', 'm-atendimentos', 'm-marcas', 'm-folgas', 'm-progresso', 'm-semanas'])
// O que está em Psicóloga só se procura lá dentro, com ou sem PIN
const SO_LA: Modulo[] = ['psicologa']
const DIZ_LINHA: Record<string, string> = { 'm-musicas': 'Música', 'm-dinheiro': 'Dinheiro', 'm-clientes': 'Cliente', 'm-servicos': 'Serviço', 'm-exercicios': 'Exercício', 'm-habitos': 'Hábito', 'm-metas': 'Meta' }
const NO_MODULO: Record<string, string> = { 'm-musicas': 'musicas/', 'm-dinheiro': 'dinheiro/', 'm-clientes': 'atendimentos/', 'm-habitos': 'habitos/', 'm-metas': 'metas/' }
// Colunas que só servem para as contas da Mesa
const SO_CONTA = new Set(['detalhe', 'medida', 'alcance', 'estado', 'jeito', 'auto', 'dias'])

export function Buscar({ aoFechar, abreTarefa, capturar }: { aoFechar: () => void; abreTarefa: (t: Tarefa) => void; capturar: (texto: string) => void }) {
  const hoje = useHoje()
  const cad = useCaderno()
  const r = useRef<HTMLDialogElement>(null)
  const [q, poeQ] = useState('')
  const [sel, poeSel] = useState(0)
  const [ind, poeInd] = useState<Indice<Item>[]>([])
  const devagar = useDeferredValue(q)
  const modulos = useModulos()
  const tranca = useTranca()

  useEffect(() => {
    if (!r.current!.open) r.current!.showModal()
  }, [])
  useEffect(() => {
    let vale = true
    const mat = new Map(cad?.mats.map(m => [m.id, m]))
    const vai = (h: string) => () => ir(h)
    const telas: [string, string, string][] = [
      ['Hoje', 'hoje', ''],
      ['Tarefas', 'tarefas', ''],
      ['Entrada', 'entrada', 'caixa de entrada inbox'],
      ...modulos.map((m): [string, string, string] => [NOMES_MODULO[m], m, PALAVRAS[m]]),
      ...(modulos.length ? ([['Evolução do treino', 'treino/evolucao', 'gráficos marcas ritmo progresso']] as [string, string, string][]) : []),
      ['Nova meta', 'metas/nova', 'criar objetivo'],
      ['Novo hábito', 'habitos/novo', 'criar rotina'],
      ['Faculdade', 'faculdade', 'caderno'],
      ['Páginas', 'paginas', 'notas documentos árvore'],
      ['Importar planilha ou texto', 'importar', 'excel google planilhas csv markdown'],
      ['Revisar cartões', 'faculdade/estudo-tudo', 'flashcards revisão'],
      ['Provas e aulas', 'faculdade/agenda', 'agenda'],
      ['Ajustes', 'ajustes', 'backup tema instalar versão'],
      ['Lixeira', 'lixeira', 'apagados excluídos'],
    ]
    const I = indexar<Item>([
      ...telas.map(([titulo, h, texto]) => ({ id: 'ir-' + h, titulo, texto, icone: <ArrowRight {...IC} />, faz: vai(h), peso: 3 })),
      { id: 'tema', titulo: temaVisto() === 'dark' ? 'Usar tema claro' : 'Usar tema escuro', icone: <SunMoon {...IC} />, faz: () => poeTema(temaVisto() === 'dark' ? 'claro' : 'escuro') },
      ...(cad?.mats ?? []).map(m => ({ id: m.id, titulo: m.nome, sub: 'Matéria no Caderno', icone: <span className="grid w-[19px] place-items-center"><Ponto cor={m.cor} /></span>, faz: vai('faculdade/materia-' + m.id), peso: 2 })),
    ])
    poeInd(I)
    // O resto entra em levas, para nunca travar quem já está digitando
    const respira = () => new Promise(r => setTimeout(r))
    ;(async () => {
      const [T, E, N, P, B, R] = await Promise.all([bd.tarefas.toArray(), bd.entrada.toArray(), lerNotas(), bd.paginas.toArray(), bd.bases.toArray(), bd.linhas.toArray()])
      if (!vale) return
      // Telas trancadas pelo PIN não deixam rastro na busca
      const pag = new Map(P.filter(p => !p.lixo && !fechado(p.modulo) && !(p.modulo && SO_LA.includes(p.modulo)) && (p.modulo !== 'atendimentos' || modulos.includes('atendimentos'))).map(p => [p.id, p]))
      const base = new Map(B.map(b => [b.id, { t: colTitulo(b).id, C: b.colunas.map(c => ({ id: c.id, tipo: c.tipo, op: new Map(c.opcoes?.map(o => [o.id, o.nome])) })) }]))
      const V: Item[] = [
        ...T.filter(t => !t.lixo).map(t => ({
          id: t.id,
          titulo: t.titulo,
          texto: t.detalhe,
          sub: t.estado === 'feita' ? 'Tarefa concluída' : t.vence ? `Tarefa para ${diaRelativo(t.vence, hoje)}${t.hora ? `, ${horaFalada(t.hora)}` : ''}` : 'Tarefa sem dia',
          icone: <CircleCheck {...IC} />,
          faz: () => abreTarefa(t),
          peso: t.estado === 'aberta' ? 2 : -2,
        })),
        ...E.filter(e => !e.lixo).map(e => ({
          id: e.id,
          titulo: e.texto.split('\n')[0]!.slice(0, 120),
          texto: e.texto,
          sub: e.tipo === 'despesa' ? `${e.recebido ? 'Recebido' : 'Gasto'}, ${reais(e.centavos ?? 0)}` : e.tipo === 'ideia' ? 'Ideia na Entrada' : 'Nota na Entrada',
          icone: <Inbox {...IC} />,
          faz: vai('entrada'),
        })),
        ...[...pag.values()].map(p => ({
          id: p.id,
          titulo: p.nome || 'Sem nome',
          texto: [p.tags?.map(t => '#' + t).join(' '), p.texto].filter(Boolean).join('\n'),
          sub: p.modulo ? `Planilha de ${NOMES_MODULO[p.modulo]}` : `${p.modelo ? 'Modelo' : p.tipo === 'planilha' ? 'Planilha' : 'Página'}${p.pai && pag.get(p.pai) ? `, em ${pag.get(p.pai)!.nome || 'Sem nome'}` : ''}`,
          icone: p.tipo === 'planilha' ? <Table2 {...IC} /> : <FileText {...IC} />,
          faz: vai(abre(p.id)),
          peso: p.fav ? 4 : 3,
        })),
        ...N.map(n => ({ id: n.id, titulo: n.t || 'Sem título', texto: n.txt, sub: `Nota do Caderno${mat.get(n.mat) ? `, ${mat.get(n.mat)!.nome}` : ''}`, icone: <BookOpen {...IC} />, faz: vai('faculdade/nota-' + n.id) })),
      ]
      // Linhas das planilhas: o que está escrito nelas, sem as contas
      for (const l of R) {
        const b = base.get(l.base)
        const p = pag.get(l.base)
        if (l.lixo || !b || !p || p.modelo || SEM_LINHA.has(l.base)) continue
        if (l.base === 'm-metas' && (l.v.medida === 'sobra' || l.v.medida === 'gasto') && fechado('dinheiro')) continue
        const conta = l.base === 'm-metas' || l.base === 'm-habitos'
        const diz = (c: (typeof b.C)[number]) => {
          const x = l.v[c.id]
          if (x === undefined || typeof x === 'boolean' || (typeof x === 'string' && x.startsWith('='))) return ''
          if (c.op.size) return (Array.isArray(x) ? x : [String(x)]).map(i => c.op.get(i) ?? '').join(' ')
          return c.tipo === 'moeda' ? reais(x as number) : c.tipo === 'data' ? String(x).split('-').reverse().join('/') : Array.isArray(x) ? '' : texto(x as string)
        }
        const T = b.C.filter(c => !conta || !SO_CONTA.has(c.id)).map(c => [c.id, diz(c)] as const).filter(x => x[1])
        if (!T.length) continue
        const nome = T.find(x => x[0] === b.t)?.[1] ?? T[0]![1]
        V.push({ id: l.id, titulo: nome.slice(0, 140), texto: T.map(x => x[1]).join(' · '), sub: DIZ_LINHA[l.base] ?? `Linha de ${p.nome || 'Sem nome'}`, icone: <Rows3 {...IC} />, faz: NO_MODULO[l.base] ? vai(NO_MODULO[l.base] + l.id) : () => (sessionStorage.setItem('linha', l.id), ir(abre(l.base)), dispatchEvent(new Event('mesa-linha'))), peso: -1 })
      }
      let letras = 0
      for (let a = 0, k = 0; k < V.length && vale; ) {
        for (letras = 0; k < V.length && letras < 60000; k++) letras += 200 + (V[k]!.texto?.length ?? 0)
        I.push(...indexar(V.slice(a, k)))
        a = k
        await respira()
      }
      if (vale) poeInd([...I])
    })()
    return () => void (vale = false)
  }, [cad, hoje, modulos.length, tranca])

  const lista = useMemo<(Item & { trecho?: string })[]>(() => {
    const t = devagar.trim()
    if (!t) return ind.slice(0, 7).map(i => i.o)
    const A = achar(t, ind, 60)
      .sort((a, b) => b.pontos + (b.o.peso ?? 0) - a.pontos - (a.o.peso ?? 0))
      .slice(0, 24)
      .map(a => ({ ...a.o, trecho: a.trecho }))
    const p = entende(t, new Date(), cad?.mats)
    const como = p.tipo === 'despesa' ? `Guardar ${p.recebido ? 'recebimento' : 'gasto'} de ${reais(p.centavos ?? 0)}` : `Guardar como ${p.tipo}`
    const novo: Item = {
      id: 'guardar',
      titulo: como,
      sub: [p.titulo, p.vence && diaRelativo(p.vence, hoje), p.hora && horaFalada(p.hora)].filter(Boolean).join(', '),
      icone: <Plus {...IC} />,
      faz: () => (p.tipo === 'despesa' && !p.centavos ? capturar(t) : void guardar(p, t)),
    }
    const pagina: Item = { id: 'pagina', titulo: `Criar página “${t.slice(0, 60)}”`, icone: <FileText {...IC} />, faz: () => { const leva = daqui(); void novaPagina({ nome: t.slice(0, 200) }).then(id => leva(abre(id))) } }
    // Com resultados, guardar fica no fim; sem nenhum, é o que sobra a fazer
    return [...A, novo, ...(t.length <= 80 ? [pagina] : [])]
  }, [devagar, ind, cad, hoje])
  useEffect(() => poeSel(0), [devagar])
  useEffect(() => {
    r.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
  }, [sel])

  const escolhe = (i: Item) => {
    r.current!.close()
    i.faz()
  }
  return (
    <dialog
      ref={r}
      aria-label="Buscar"
      onClose={aoFechar}
      onPointerDown={e => e.target === r.current && r.current.close()}
      className="mt-[max(10px,env(safe-area-inset-top))] w-[min(620px,calc(100vw-20px))] max-w-none rounded-2xl bg-papel p-0 md:mt-[12vh]"
    >
      <div className="flex max-h-[min(640px,84dvh)] flex-col">
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-expanded
          aria-controls="achados"
          aria-activedescendant={lista[sel] ? 'achado-' + sel : undefined}
          aria-label="Buscar ou guardar"
          enterKeyHint="go"
          autoComplete="off"
          placeholder="Buscar, ou escrever para guardar"
          className="w-full border-b border-linha bg-transparent px-5 py-4 text-lg! outline-none"
          value={q}
          onChange={e => poeQ(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              poeSel(s => (s + (e.key === 'ArrowDown' ? 1 : -1) + lista.length) % Math.max(1, lista.length))
            } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              const i = e.ctrlKey || e.metaKey ? lista.find(i => i.id === 'guardar') : q === devagar ? lista[sel] : undefined
              if (i) escolhe(i)
            }
          }}
        />
        <ul id="achados" role="listbox" aria-label="Resultados" className="overflow-y-auto p-2">
          {lista.map((i, k) => (
            <li
              key={i.id}
              id={'achado-' + k}
              role="option"
              aria-selected={k === sel}
              onPointerMove={() => k !== sel && poeSel(k)}
              onClick={() => escolhe(i)}
              className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 ${k === sel ? 'bg-suave' : ''}`}
            >
              {i.icone}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{i.titulo}</span>
                {(i.trecho || i.sub) && (
                  <span className="block truncate text-[14.5px] text-ink2">
                    {i.sub}
                    {i.trecho && `${i.sub ? ': ' : ''}${i.trecho}`}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  )
}

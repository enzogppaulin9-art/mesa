import { ArrowRight, BookOpen, CircleCheck, Inbox, Plus, SunMoon } from 'lucide-react'
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useHoje } from '../../app/aparelho'
import { ir } from '../../app/rota'
import { poeTema, temaVisto } from '../../app/tema'
import { bd } from '../../dados/banco'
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
export function Buscar({ aoFechar, abreTarefa, capturar }: { aoFechar: () => void; abreTarefa: (t: Tarefa) => void; capturar: (texto: string) => void }) {
  const hoje = useHoje()
  const cad = useCaderno()
  const r = useRef<HTMLDialogElement>(null)
  const [q, poeQ] = useState('')
  const [sel, poeSel] = useState(0)
  const [ind, poeInd] = useState<Indice<Item>[]>([])
  const devagar = useDeferredValue(q)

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
      ['Faculdade', 'faculdade', 'caderno'],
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
      const [T, E, N] = await Promise.all([bd.tarefas.toArray(), bd.entrada.toArray(), lerNotas()])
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
        ...N.map(n => ({ id: n.id, titulo: n.t || 'Sem título', texto: n.txt, sub: `Nota do Caderno${mat.get(n.mat) ? `, ${mat.get(n.mat)!.nome}` : ''}`, icone: <BookOpen {...IC} />, faz: vai('faculdade/nota-' + n.id) })),
      ]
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
  }, [cad, hoje])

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
    // Com resultados, guardar fica no fim; sem nenhum, é o que sobra a fazer
    return [...A, novo]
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

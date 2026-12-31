import { ChevronLeft, ChevronRight, Table2 } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Modulo } from '../../dados/esquema'
import { usePaginas } from '../../dados/vivo'
import { Ponto, SoIcone } from '../../ui/ui'
import { abre } from '../paginas/arvore'
import { SEMENTES } from './sementes'

/** No pé de cada módulo: as planilhas dele, com filtros, gráficos e exportação */
export function Planilhas({ m }: { m: Modulo }) {
  const P = usePaginas()
  const S = SEMENTES.filter(s => s.modulo === m && P?.has(s.id))
  if (!S.length) return null
  return (
    <nav aria-label="Planilhas deste módulo" className="vidro mt-4 px-4 pt-3 pb-2">
      <h2 className="font-semibold">Ver como planilha</h2>
      <p className="mt-1 flex flex-wrap gap-2">
        {S.map(s => (
          <a key={s.id} href={'#/' + abre(s.id)} className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-tinta hover:bg-suave">
            <Table2 size={18} aria-hidden /> {P!.get(s.id)!.nome || s.nome}
          </a>
        ))}
      </p>
    </nav>
  )
}

/** Uma escolha entre várias, em botões que quebram a linha. Tocar de novo tira a escolha */
export function Fichas<T extends string>({ rotulo, valor, opcoes, muda, obriga, some }: { rotulo: string; valor: T | undefined; opcoes: { id: T; nome: string; cor?: number }[]; muda: (v: T | undefined) => void; obriga?: boolean; some?: boolean }) {
  return (
    <fieldset>
      <legend className={some ? 'sr-only' : 'mb-1 text-[15px] font-semibold'}>{rotulo}</legend>
      <div className="flex flex-wrap gap-1.5">
        {opcoes.map(o => {
          const sim = o.id === valor
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={sim}
              onClick={() => muda(sim && !obriga ? undefined : o.id)}
              className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-full border px-3.5 text-left font-semibold wrap-anywhere ${sim ? 'border-transparent bg-acento text-sobre' : 'leve hover:bg-forte'}`}
            >
              {o.cor !== undefined && !sim && <Ponto cor={o.cor} />}
              {o.nome}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
/** Esforço percebido, de 1 a 10 */
export function Esforco({ valor, muda }: { valor: number | undefined; muda: (n: number | undefined) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 text-[15px] font-semibold">Esforço</legend>
      <div className="grid grid-cols-10 gap-1">
        {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
          <button key={n} type="button" aria-label={`Esforço ${n} de 10`} aria-pressed={valor === n} onClick={() => muda(valor === n ? undefined : n)} className={`min-h-11 rounded-lg font-semibold tabular-nums ${valor === n ? 'bg-acento text-sobre' : 'bg-suave hover:bg-forte'}`}>
            {n}
          </button>
        ))}
      </div>
      <p className="mt-1 flex justify-between text-[14.5px] text-ink2">
        <span>Leve</span>
        <span>No limite</span>
      </p>
    </fieldset>
  )
}
/** Andar entre meses, semanas ou dias */
export function Passador({ titulo, antes, depois, vai, children }: { titulo: string; antes: string; depois: string; vai: (d: -1 | 1) => void; children?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-1.5">
      <SoIcone rotulo={antes} onClick={() => vai(-1)}>
        <ChevronLeft size={22} aria-hidden />
      </SoIcone>
      <h2 aria-live="polite" className="min-w-0 text-center text-xl font-bold first-letter:uppercase">
        {titulo}
      </h2>
      <SoIcone rotulo={depois} onClick={() => vai(1)}>
        <ChevronRight size={22} aria-hidden />
      </SoIcone>
      {children}
    </div>
  )
}
/** Números do alto da tela: um rótulo curto e o valor grande */
export function Numeros({ L }: { L: [string, string][] }) {
  return (
    <dl className={`mb-4 grid gap-2.5 md:gap-4 ${L.length === 2 ? 'grid-cols-2' : 'grid-cols-[repeat(auto-fit,minmax(104px,1fr))]'}`}>
      {L.map(([t, v]) => (
        <div key={t} className="vidro min-w-0 px-4 py-3">
          <dt className="text-[14.5px] text-ink2">{t}</dt>
          <dd className="font-tit text-[clamp(18px,5.2vw,26px)] leading-tight font-extrabold tabular-nums wrap-anywhere">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

import { Pause, Timer } from 'lucide-react'
import { ir } from '../../app/rota'
import { falta, mostraFalta, useFoco, useSegundos } from './relogio'

/** Nas outras telas, o tempo que falta fica sempre à vista */
export function FocoAndando({ longe }: { longe: boolean }) {
  const f = useFoco()
  useSegundos(!!f && !f.desde && longe)
  if (!f || !longe) return null
  return (
    <button type="button" onClick={() => ir('foco')} aria-label={`${f.fase === 'foco' ? 'Foco' : 'Descanso'}: faltam ${mostraFalta(falta(f))}. Abrir`} className={`fixed bottom-[calc(94px+env(safe-area-inset-bottom))] left-4 z-30 flex min-h-12 items-center gap-2 rounded-full px-4 font-bold shadow-lg md:right-6 md:bottom-6 md:left-auto tabular-nums ${f.fase === 'foco' ? 'bg-ink text-papel' : 'bg-marca'}`}>
      {f.desde ? <Pause size={16} aria-hidden /> : <Timer size={16} aria-hidden />}
      {mostraFalta(falta(f))}
    </button>
  )
}

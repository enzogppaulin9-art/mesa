import { useEffect, useMemo } from 'react'
import { useHoje } from '../app/aparelho'
import { Motor, type Planilha } from '../motor/base'
import { carregarLinhas, folha, reunir, useBases, usePaginas, useVersao } from './vivo'

export interface Aberta {
  motor: Motor
  p: Planilha
  /** Falta chegar o resto das linhas desta ou de uma planilha usada nas contas */
  vindo: boolean
}
export function useMotor(id: string | undefined): Aberta | null {
  const hoje = useHoje()
  const paginas = usePaginas()
  const bases = useBases()
  const v = useVersao()
  const r = useMemo(() => (id && paginas && bases ? reunir(id, paginas, bases) : null), [id, paginas, bases, v])
  const faltam = r?.faltam.join(' ')
  useEffect(() => {
    if (faltam) for (const b of faltam.split(' ')) carregarLinhas(b)
  }, [faltam])
  return useMemo(() => {
    const p = id ? r?.P.get(id) : undefined
    if (!r || !p || !folha(id!)) return null
    return { motor: new Motor(r.P, hoje), p, vindo: [...r.P.keys()].some(b => !folha(b)?.tudo) }
  }, [r, id, hoje])
}

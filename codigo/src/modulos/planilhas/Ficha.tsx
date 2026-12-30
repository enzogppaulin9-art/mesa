import { Copy, Trash2 } from 'lucide-react'
import { useEffect } from 'react'
import { fazer } from '../../app/avisos'
import { excluir } from '../../dados/gravar'
import type { Aberta } from '../../dados/useMotor'
import { Botao, Dialogo } from '../../ui/ui'
import { anotar, duplicarLinha } from './acoes'
import { Campo } from './campos'

/** Uma linha inteira, com todos os campos. No celular, é o jeito mais confortável de preencher */
export function Ficha({ a, id, aoFechar }: { a: Aberta; id: string; aoFechar: () => void }) {
  const i = a.motor.posicao(a.p.id, id)
  useEffect(() => {
    if (i === undefined && !a.vindo) aoFechar()
  }, [i, a.vindo])
  if (i === undefined) return null
  const l = a.p.linhas[i]!
  return (
    <Dialogo titulo={a.motor.titulo(a.p.id, i).slice(0, 80) || 'Linha sem nome'} aoFechar={aoFechar}>
      <div className="grid gap-4">
        {a.p.base.colunas.map(c => (
          <Campo key={c.id} m={a.motor} b={a.p.id} i={i} c={c} />
        ))}
      </div>
      <footer className="mt-6 flex flex-wrap justify-between gap-2 border-t border-linha pt-4">
        <Botao
          jeito="risco"
          onClick={async () => {
            aoFechar()
            await fazer(anotar(excluir('linhas', l.id)), 'Linha excluída.')
          }}
        >
          <Trash2 size={18} aria-hidden /> Excluir
        </Botao>
        <span className="flex gap-2">
          <Botao onClick={() => fazer(duplicarLinha(l), 'Linha duplicada.')}>
            <Copy size={18} aria-hidden /> Duplicar
          </Botao>
          <Botao jeito="cheio" onClick={aoFechar}>
            Pronto
          </Botao>
        </span>
      </footer>
    </Dialogo>
  )
}

import { Plus, Table2, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Cabeca } from '../../app/Cabeca'
import { ir } from '../../app/rota'
import { fechado, useTranca } from '../../app/tranca'
import { useBases, usePaginas } from '../../dados/vivo'
import { quantos } from '../../motor/texto'
import { Botao, Dialogo, Nada } from '../../ui/ui'
import { COM_PLANILHAS, NOMES_MODULO } from '../nucleo/telas'
import { novaAqui } from '../paginas/Nova'
import { grupos, naTela, type DoQuadro, type Grupo } from './grupos'
import { Quadros, useAjustePainel } from './Quadro'
import { NoPainel as Psicologa } from '../psicologa/NoPainel'
import { Dinheiro, Musicas, Treino } from './Quadros'

/** A segunda aba: treino, músicas, dinheiro e psicóloga em quadros pequenos, e as planilhas abertas logo abaixo */
export function Painel() {
  const P = usePaginas()
  const B = useBases()
  const [aj, poeAj] = useAjustePainel()
  const tranca = useTranca()
  const [escolhe, poeEscolhe] = useState(false)
  // As de Dinheiro e de Músicas também podem vir para cá; com o PIN fechado, as do Dinheiro somem
  const G = useMemo(() => {
    if (!P || !B || !aj) return null
    const L = [undefined, ...COM_PLANILHAS.filter(m => !fechado(m))].flatMap(m => grupos(P, B, aj, m))
    const o = (g: Grupo, i: number) => aj[g.id]?.ordem ?? 1000 + i
    return L.map((g, i) => ({ g, o: o(g, i) })).sort((a, b) => a.o - b.o).map(x => x.g)
  }, [P, B, aj, tranca])
  if (!P || !B || !aj || !G) return null
  const V = G.filter(g => naTela(g, aj))
  const muda = (id: string, q: DoQuadro) => poeAj({ ...aj, [id]: q })
  return (
    <>
      <Cabeca curta titulo="Painel">
        {G.length > 0 && (
          <Botao jeito="vidro" className="max-md:px-3.5" onClick={() => poeEscolhe(true)}>
            <Table2 size={18} aria-hidden /> Planilhas
          </Botao>
        )}
      </Cabeca>
      <div className="mb-4 grid grid-cols-2 gap-2.5 max-md:mt-3 md:mb-5 md:gap-4 xl:grid-cols-4">
        <Treino B={B} />
        <Musicas B={B} />
        <Dinheiro B={B} />
        <Psicologa B={B} />
      </div>
      <Quadros V={V} resto={G.filter(g => !naTela(g, aj))} B={B} aj={aj} poeAj={poeAj} some />
      {!G.length ? (
        <section className="vidro p-4">
          <h2 className="text-lg font-bold">Planilhas</h2>
          <p className="mt-1">Nenhuma ainda. Assim que você trouxer ou criar uma, ela aparece aberta aqui.</p>
          <p className="mt-3 flex flex-wrap gap-2">
            <Botao jeito="cheio" onClick={() => ir('importar')}>
              <Upload size={18} aria-hidden /> Importar
            </Botao>
            <Botao onClick={() => novaAqui()}>
              <Plus size={18} aria-hidden /> Criar
            </Botao>
          </p>
        </section>
      ) : (
        !V.length && <Nada>As suas planilhas estão fora do Painel. Toque em Planilhas, no alto, para mostrar.</Nada>
      )}
      {escolhe && (
        <Dialogo titulo="Planilhas no Painel" aoFechar={() => poeEscolhe(false)}>
          <ul>
            {G.map(g => (
              <li key={g.id} className="border-b border-linha last:border-0">
                <label className="flex min-h-13 items-center gap-3 py-1.5">
                  <input type="checkbox" className="size-6 flex-none accent-(--acento)" checked={naTela(g, aj)} onChange={e => muda(g.id, { ...aj[g.id], fora: g.m ? (e.target.checked ? false : undefined) : e.target.checked ? undefined : true })} />
                  <span className="min-w-0">
                    <span className="block wrap-anywhere">{g.nome}</span>
                    {(g.m || g.abas.length > 1) && <span className="block text-[14.5px] text-ink2">{[g.m && `Em ${NOMES_MODULO[g.m]}`, g.abas.length > 1 && quantos(g.abas.length, 'planilha', 'planilhas')].filter(Boolean).join(', ')}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex flex-wrap gap-2 border-t border-linha pt-4">
            <Botao onClick={() => (poeEscolhe(false), ir('importar'))}>
              <Upload size={18} aria-hidden /> Importar
            </Botao>
            <Botao onClick={() => (poeEscolhe(false), novaAqui())}>
              <Plus size={18} aria-hidden /> Nova
            </Botao>
          </p>
        </Dialogo>
      )}
    </>
  )
}

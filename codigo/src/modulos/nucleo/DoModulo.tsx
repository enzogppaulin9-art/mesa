import { Plus, Table2 } from 'lucide-react'
import { useMemo } from 'react'
import { Cabeca } from '../../app/Cabeca'
import { ir, trocar } from '../../app/rota'
import { PROTEGIDOS, useTranca } from '../../app/tranca'
import type { Modulo } from '../../dados/esquema'
import { useBases, usePaginas } from '../../dados/vivo'
import { Botao, Escolha } from '../../ui/ui'
import { grupos } from '../painel/grupos'
import { Quadros, useAjustePainel } from '../painel/Quadro'
import { Planilhas } from './pecas'
import { NOMES_MODULO } from './telas'

const TELA: Partial<Record<Modulo, string>> = { dinheiro: 'Lançamentos', musicas: 'Repertório' }
/** No alto do módulo: a tela dele ou as planilhas que a pessoa pôs ali */
export const DuasPartes = ({ m, em }: { m: Modulo; em: 'tela' | 'planilhas' }) => (
  <Escolha
    rotulo={`Partes de ${NOMES_MODULO[m]}`}
    className="mb-4 max-w-md"
    valor={em}
    opcoes={[
      ['tela', TELA[m] ?? NOMES_MODULO[m]],
      ['planilhas', 'Planilhas'],
    ]}
    muda={v => trocar(m + (v === 'planilhas' ? '/planilhas' : ''))}
  />
)

/** As planilhas da própria pessoa dentro de Dinheiro ou de Músicas, abertas como no Painel */
export function DoModulo({ m }: { m: Modulo }) {
  const P = usePaginas()
  const B = useBases()
  const [aj, poeAj] = useAjustePainel()
  const { ligada, antiga } = useTranca()
  const G = useMemo(() => (P && B && aj ? grupos(P, B, aj, m) : null), [P, B, aj, m])
  const soltas = useMemo(() => (P ? [...P.values()].filter(p => p.modulo === m && p.tipo === 'texto' && !p.lixo && !p.modelo && !G?.some(g => g.id === p.id || g.abas.some(a => a.pai === p.id)) && !p.pai) : []), [P, G, m])
  return (
    <>
      <Cabeca titulo={NOMES_MODULO[m]} />
      <DuasPartes m={m} em="planilhas" />
      {G && B && aj && (
        <>
          <Quadros V={G} B={B} aj={aj} poeAj={poeAj} />
          {!G.length && (
            <section className="vidro mb-4 max-w-3xl p-4">
              <h2 className="flex items-center gap-2.5 text-lg font-bold">
                <Table2 size={20} aria-hidden className="text-tinta" /> As suas planilhas de {NOMES_MODULO[m].toLowerCase()}
              </h2>
              <p className="mt-1">Traga uma do Google Drive ou uma que você já baixou. Ela fica aberta aqui, dá para editar e funciona sem internet.</p>
            </section>
          )}
          {ligada && !antiga && PROTEGIDOS.includes(m) && G.length > 0 && <p className="mb-3 max-w-3xl text-[15px] text-ink2">Com o PIN, as linhas destas planilhas ficam cifradas. Os nomes delas, não.</p>}
          <Botao jeito="cheio" className="mb-4" onClick={() => ir('importar/no-' + m)}>
            <Plus size={18} aria-hidden /> Adicionar planilha
          </Botao>
          {soltas.map(p => (
            <a key={p.id} href={'#/p/' + p.id} className="vidro mb-4 flex min-h-12 max-w-3xl items-center px-4 font-semibold">
              {p.nome || 'Sem nome'}
            </a>
          ))}
          <div className="max-w-3xl">
            <Planilhas m={m} />
          </div>
        </>
      )}
    </>
  )
}

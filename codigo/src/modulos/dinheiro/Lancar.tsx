import { useState } from 'react'
import { fazer } from '../../app/avisos'
import { centavosDe, reais } from '../../dados/dinheiro'
import type { Linha } from '../../dados/esquema'
import { excluir, gravar } from '../../dados/gravar'
import { Botao, Dialogo, Escolha, Rotulo } from '../../ui/ui'
import { useOpcoes } from '../nucleo/ganchos'
import { celulas, garantir, novaLinhaDe, numeroDe, textoDe } from '../nucleo/modulo'
import { Fichas } from '../nucleo/pecas'
import { categoriaDe } from './contas'

/** Lançar o que entrou ou saiu, ou corrigir um lançamento */
export function Lancar({ l, T, dia, aoFechar }: { l?: Linha; T: Linha[]; dia: string; aoFechar: () => void }) {
  const categorias = useOpcoes('m-dinheiro', 'categoria')
  const formas = useOpcoes('m-dinheiro', 'forma')
  const v0 = numeroDe(l?.v.valor)
  const [valor, poeValor] = useState(v0 === undefined ? '' : (Math.abs(v0) / 100).toFixed(2).replace('.', ','))
  const [entra, poeEntra] = useState((v0 ?? 0) > 0)
  const [descricao, poeDescricao] = useState(textoDe(l?.v.descricao))
  const [data, poeData] = useState(textoDe(l?.v.data) || dia)
  const [mao, poeMao] = useState<string | undefined | null>(l ? textoDe(l.v.categoria) || undefined : null)
  const [forma, poeForma] = useState(textoDe(l?.v.forma) || undefined)
  const [faltou, poeFaltou] = useState(false)
  const c = centavosDe(valor)
  // Até a pessoa escolher, a categoria acompanha a descrição
  const categoria = mao === null ? categoriaDe(descricao, T, id => categorias.some(o => o.id === id)) : mao
  return (
    <Dialogo titulo={l ? 'Lançamento' : 'Lançar'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (!c) return poeFaltou(true)
          const v = { data: data || dia, descricao: descricao.trim() || undefined, valor: entra ? c : -c, categoria, forma }
          await garantir('dinheiro')
          if (await fazer(gravar([l ? celulas(l.id, v) : novaLinhaDe('m-dinheiro', v)]), l ? undefined : `${reais(c)} ${entra ? 'recebidos' : 'gastos'}, guardado.`)) aoFechar()
        }}
      >
        <Escolha rotulo="Entrou ou saiu" valor={entra ? 'entrou' : 'saiu'} opcoes={[['saiu', 'Gastei'], ['entrou', 'Recebi']]} muda={x => poeEntra(x === 'entrou')} />
        <div className="grid grid-cols-2 gap-3">
          <Rotulo t="Valor (R$)">
            <input data-foco={l ? undefined : ''} className="campo text-xl! font-semibold tabular-nums" inputMode="decimal" placeholder="0,00" aria-invalid={faltou && !c} value={valor} onChange={e => (poeValor(e.target.value), poeFaltou(false))} />
          </Rotulo>
          <Rotulo t="Dia">
            <input type="date" className="campo" value={data} onChange={e => poeData(e.target.value)} />
          </Rotulo>
        </div>
        {faltou && !c && <p role="alert" className="-mt-2 text-alerta">Escreva o valor, como 32,50.</p>}
        <Rotulo t="Descrição">
          <input className="campo" maxLength={300} value={descricao} onChange={e => poeDescricao(e.target.value)} />
        </Rotulo>
        <Fichas rotulo="Categoria" valor={categoria} opcoes={categorias} muda={poeMao} />
        <Fichas rotulo="Forma" valor={forma} opcoes={formas} muda={poeForma} />
        <footer className="flex items-center justify-between gap-3">
          {l ? (
            <Botao jeito="risco" onClick={() => (aoFechar(), fazer(excluir('linhas', l.id), 'Foi para a lixeira.'))}>
              Excluir
            </Botao>
          ) : (
            <span />
          )}
          <Botao type="submit" jeito="cheio">
            Guardar
          </Botao>
        </footer>
      </form>
    </Dialogo>
  )
}

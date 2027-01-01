import { useState } from 'react'
import { fazer } from '../../app/avisos'
import { centavosDe } from '../../dados/dinheiro'
import type { Linha } from '../../dados/esquema'
import { excluir, gravar } from '../../dados/gravar'
import { Botao, Dialogo, Escolha, Rotulo } from '../../ui/ui'
import { useOpcoes } from '../nucleo/ganchos'
import { celulas, garantir, numeroDe, textoDe } from '../nucleo/modulo'
import { Fichas } from '../nucleo/pecas'
import { categoriaDe } from './contas'
import { Destino, lancar, useDestino } from './Destino'

/** Lançar o que entrou ou saiu, em Lançamentos ou em outra planilha (`em`), ou corrigir um lançamento */
export function Lancar({ l, T = [], dia, em, aoFechar }: { l?: Linha; T?: Linha[]; dia: string; em?: string; aoFechar: () => void }) {
  const d = useDestino(em)
  const catL = useOpcoes('m-dinheiro', 'categoria')
  const formaL = useOpcoes('m-dinheiro', 'forma')
  const categorias = l ? catL : d.categorias
  const formas = l ? formaL : d.formas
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
  const categoria = mao === null ? (l ? categoriaDe(descricao, T, id => categorias.some(o => o.id === id)) : d.palpiteCategoria(descricao)) : mao
  const x = { dia: data || dia, descricao, centavos: c ?? 0, entra, categoria, forma }
  // Cada planilha tem as categorias dela
  const troca = (id: string) => (d.troca(id), poeMao(null), poeForma(undefined))
  return (
    <Dialogo titulo={l ? 'Lançamento' : 'Lançar'} aoFechar={aoFechar}>
      <form
        className="grid gap-4"
        onSubmit={async e => {
          e.preventDefault()
          if (!c) return poeFaltou(true)
          if (!l) return void ((await lancar(x, d.pedida)) && aoFechar())
          await garantir('dinheiro')
          if (await fazer(gravar([celulas(l.id, { data: x.dia, descricao: descricao.trim() || undefined, valor: entra ? c : -c, categoria, forma })]))) aoFechar()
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
        {!l && <Destino d={{ ...d, troca }} x={x} />}
        {categorias.length > 0 && <Fichas rotulo="Categoria" valor={categoria} opcoes={categorias} muda={poeMao} />}
        {formas.length > 0 && <Fichas rotulo="Forma" valor={forma} opcoes={formas} muda={poeForma} />}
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

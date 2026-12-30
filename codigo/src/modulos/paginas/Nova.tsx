import { useLiveQuery } from 'dexie-react-hooks'
import { FileText, LayoutTemplate, MessageCircleQuestion, Table2, Upload } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { aviso } from '../../app/avisos'
import { abrirNova } from '../../app/janelas'
import { daqui, ir } from '../../app/rota'
import { bd } from '../../dados/banco'
import { lojaPaginas } from '../../dados/vivo'
import { useSinc } from '../../sync/estado'
import { Dialogo } from '../../ui/ui'
import { Descrever } from '../claude/Pedidos'
import { novaPlanilha } from '../planilhas/acoes'
import { abre, copiar, nomeDe, novaPagina, ordemNova } from './arvore'
import { PRONTOS } from './modelos'
import { ligacoes, soTexto } from './markdown'

export const novaAqui = (pai?: string) => abrirNova(pai)

/** Página em branco, planilha, arquivo ou modelo: tudo que pode nascer na árvore */
export function Nova({ pai, aoFechar }: { pai?: string; aoFechar: () => void }) {
  const M = useLiveQuery(async () => (await bd.paginas.toArray()).filter(p => p.modelo && !p.lixo).map(({ id, nome }) => ({ id, nome })), [])
  const { ligada } = useSinc()
  const [descreve, poeDescreve] = useState(false)
  const vai = async (p: Promise<string>) => {
    const leva = daqui()
    try {
      const id = await p
      aoFechar()
      leva(abre(id))
    } catch (e) {
      console.error(e)
      aviso('Não consegui criar. Tente de novo.')
    }
  }
  const item = (k: string, icone: ReactNode, nome: string, diz: string, faz: () => void) => (
    <li key={k}>
      <button type="button" onClick={faz} className="flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-suave">
        {icone}
        <span>
          <span className="block font-semibold">{nome}</span>
          {diz && <span className="block text-[14.5px] text-ink2">{diz}</span>}
        </span>
      </button>
    </li>
  )
  const ic = { size: 21, 'aria-hidden': true, className: 'flex-none text-tinta' } as const
  const dentro = pai && lojaPaginas.dados?.get(pai)
  if (descreve) return <Descrever aoFechar={aoFechar} />
  return (
    <Dialogo titulo={dentro ? `Nova em ${nomeDe(dentro).slice(0, 40)}` : 'Nova página'} aoFechar={aoFechar}>
      <ul className="-mx-2">
        {item('p', <FileText {...ic} />, 'Página', 'Texto, listas, imagens e PDF', () => vai(novaPagina({ pai })))}
        {item('t', <Table2 {...ic} />, 'Planilha', 'Colunas com tipo, contas, quadro, calendário e gráfico', () => vai(novaPlanilha('', pai, ordemNova(lojaPaginas.dados, pai))))}
        {item('i', <Upload {...ic} />, 'Trazer do Excel ou do Google Planilhas', 'Arquivo .xlsx, .csv ou .md', () => {
          aoFechar()
          ir('importar' + (pai ? '/em-' + pai : ''))
        })}
        {ligada && item('c', <MessageCircleQuestion {...ic} />, 'Pedir uma planilha ao Claude', 'Você descreve, e ele monta', () => poeDescreve(true))}
      </ul>
      <h3 className="mt-4 mb-1 font-sans text-[16px] font-bold">Modelos</h3>
      <ul className="-mx-2">
        {M?.map(m => item(m.id, <LayoutTemplate {...ic} />, nomeDe(m), '', () => vai(copiar(m.id, { nome: m.nome, pai }))))}
        {PRONTOS.map(m =>
          item(m.id, <LayoutTemplate {...ic} />, m.nome, m.diz, () => {
            const blocos = m.blocos()
            vai(novaPagina({ nome: m.nome, pai, blocos, texto: soTexto(blocos), liga: ligacoes(blocos) }))
          }),
        )}
      </ul>
    </Dialogo>
  )
}

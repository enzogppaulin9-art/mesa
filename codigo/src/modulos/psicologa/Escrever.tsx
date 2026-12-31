import { ArrowDown, ArrowUp, ChevronLeft, Ellipsis, FoldVertical, Hash, MessageCircle, Pilcrow, Plus, SquareSplitVertical, Trash2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { fazer } from '../../app/avisos'
import { ir } from '../../app/rota'
import type { Dia } from '../../dados/datas'
import { gravar } from '../../dados/gravar'
import { Botao, Dialogo, Escolha, SoIcone } from '../../ui/ui'
import { celulas } from '../nucleo/modulo'
import { ItemMenu } from '../paginas/Topo'
import { COMECOS, DA_SESSAO, mover, porParagrafo, type Bloco, type Reflexao, type Tudo } from './contas'
import { EscolherTopicos, Etiqueta, poeTopicos } from './pecas'
import { dividir, excluirBloco, excluirReflexao, foco, juntar, limpar, maisBloco, mudaBloco, useEscrito } from './usar'

const mudaReflexao = (id: string, v: Record<string, string | undefined>) => fazer(gravar([celulas(id, v)]))

/** Uma reflexão, ou o que ficou de uma sessão: blocos que se escrevem direto e se guardam sozinhos */
export function Escrever({ r, x, hoje }: { r: Reflexao; x: Tudo; hoje: Dia }) {
  const nome = useEscrito(r.nome, s => mudaReflexao(r.id, { nome: s || undefined }))
  useEffect(() => () => void limpar(r.id), [r.id])
  const prontos = (r.sessao ? DA_SESSAO : COMECOS).filter(c => !r.B.some(b => b.nome === c))
  return (
    <div className="max-w-3xl">
      <header className="mb-3">
        <div className="sobre-cena flex min-h-11 items-center gap-1">
          <a href={r.sessao ? '#/psicologa/sessoes' : '#/psicologa'} className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-full pr-3 pl-1.5 font-semibold hover:bg-suave">
            <ChevronLeft size={21} aria-hidden /> {r.sessao ? 'Sessões' : 'Reflexões'}
          </a>
          <SoIcone
            rotulo={r.sessao ? 'Excluir a sessão' : 'Excluir a reflexão'}
            className="ml-auto text-ink!"
            onClick={async () => (await excluirReflexao(r)) && ir(r.sessao ? 'psicologa/sessoes' : 'psicologa')}
          >
            <Trash2 size={20} aria-hidden />
          </SoIcone>
        </div>
        <textarea
          {...nome.campo}
          rows={1}
          aria-label="Título"
          placeholder={r.sessao ? 'Sessão' : 'Título, se quiser'}
          maxLength={200}
          onKeyDown={e => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
            e.preventDefault()
            document.querySelector<HTMLElement>('[data-texto]')?.focus()
          }}
          className="sobre-cena field-sizing-content block w-full resize-none rounded-lg bg-transparent font-tit text-[clamp(25px,3.2vw,34px)]! leading-[1.15] font-extrabold outline-none placeholder:text-ink2 focus-visible:outline-none"
        />
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <Escolha rotulo="O que é" className="flex-[1_1_220px] sm:max-w-72" valor={r.sessao ? 'sessao' : 'reflexao'} opcoes={[['reflexao', 'Reflexão'], ['sessao', 'Sessão']]} muda={tipo => mudaReflexao(r.id, { tipo })} />
          <input type="date" className="campo w-auto! flex-[0_1_170px]" aria-label="Dia" value={r.data} onChange={e => e.target.value && mudaReflexao(r.id, { data: e.target.value })} />
        </div>
      </header>
      {r.B.map((b, i) => (
        <UmBloco key={b.id} b={b} i={i} r={r} x={x} />
      ))}
      <section aria-label="Mais blocos" className="vidro mb-4 flex flex-wrap gap-2 p-3">
        <Botao jeito="cheio" onClick={() => maisBloco(r, hoje)}>
          <Plus size={18} aria-hidden /> Bloco
        </Botao>
        {prontos.map(c => (
          <Botao key={c} onClick={() => maisBloco(r, hoje, c)}>
            <Plus size={16} aria-hidden /> {c}
          </Botao>
        ))}
      </section>
    </div>
  )
}

function UmBloco({ b, i, r, x }: { b: Bloco; i: number; r: Reflexao; x: Tudo }) {
  const nome = useEscrito(b.nome, s => mudaBloco(b.id, { nome: s.trim() || undefined }))
  const texto = useEscrito(b.texto, s => mudaBloco(b.id, { texto: s || undefined }))
  const area = useRef<HTMLTextAreaElement>(null)
  const [abre, poeAbre] = useState<'topicos' | 'mais' | null>(null)
  // Antes de a tela aparecer, para nenhuma letra digitada logo em seguida se perder
  useLayoutEffect(() => {
    if (foco.id !== b.id) return
    foco.id = ''
    area.current?.focus({ preventScroll: true })
    area.current?.closest('section')?.scrollIntoView({ block: 'center' })
  })
  const corta = async (paragrafos = false) => {
    const t = texto.valor
    // O campo lembra onde o cursor estava mesmo depois de o toque ir para o botão
    const c = area.current?.selectionStart ?? null
    await texto.salva()
    if (await dividir(r, b, t, c, paragrafos)) texto.larga()
  }
  const T = x.T.filter(t => b.topicos.includes(t.id))
  const bot = 'min-h-10! px-3! text-[15px]'
  const fecha = (f: () => unknown) => () => (poeAbre(null), void f())
  return (
    <section data-bloco={b.id} aria-label={b.nome || `Bloco ${i + 1}`} className="vidro mb-3 px-4 pt-1.5 pb-3">
      <div className="flex items-center gap-1">
        <input {...nome.campo} aria-label="Título do bloco" placeholder={`Bloco ${i + 1}`} maxLength={120} className="min-h-11 min-w-0 flex-1 bg-transparent text-lg font-bold outline-none placeholder:text-ink2" />
        <SoIcone rotulo={`Mais opções de ${b.nome || `bloco ${i + 1}`}`} className="-mr-2 text-ink!" onClick={() => poeAbre('mais')}>
          <Ellipsis size={20} aria-hidden />
        </SoIcone>
      </div>
      <textarea
        {...texto.campo}
        ref={area}
        data-texto
        aria-label={`Texto de ${b.nome || `bloco ${i + 1}`}`}
        placeholder="Escreva à vontade"
        maxLength={100000}
        className="field-sizing-content block min-h-18 w-full resize-none bg-transparent text-[17px] leading-relaxed outline-none placeholder:text-ink2"
      />
      {T.length > 0 && (
        <p className="mt-1 mb-2 flex flex-wrap gap-1.5">
          {T.map(t => (
            <a key={t.id} href={'#/psicologa/t-' + t.id} className="max-w-full">
              <Etiqueta t={t} />
            </a>
          ))}
        </p>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        <Botao className={bot} onClick={() => poeAbre('topicos')}>
          <Hash size={16} aria-hidden /> Tópico
        </Botao>
        <Botao className={`${bot} ${b.levar ? 'bg-acento! text-sobre!' : ''}`} aria-pressed={b.levar} title="Levar para a sessão" onClick={() => mudaBloco(b.id, { levar: b.levar ? undefined : true, falado: undefined }, b.levar ? 'Saiu da lista da sessão.' : 'Na lista para levar à sessão.')}>
          <MessageCircle size={16} aria-hidden /> Levar
        </Botao>
        <Botao className={bot} onClick={() => corta()}>
          <SquareSplitVertical size={16} aria-hidden /> Dividir
        </Botao>
      </div>
      {abre === 'topicos' && (
        <Dialogo titulo="Tópicos deste bloco" aoFechar={() => poeAbre(null)}>
          <EscolherTopicos T={x.T} sim={b.topicos} muda={L => fazer(poeTopicos(b, L))} />
          <p className="mt-3 text-ink2">O bloco também aparece em Recordações, dentro de cada tópico.</p>
        </Dialogo>
      )}
      {abre === 'mais' && (
        <Dialogo titulo={b.nome || `Bloco ${i + 1}`} aoFechar={() => poeAbre(null)}>
          <ul className="-mx-2">
            <ItemMenu icone={<ArrowUp size={20} aria-hidden />} desligado={!i} faz={fecha(() => fazer(gravar(mover(r.B, b.id, -1))))}>
              Subir
            </ItemMenu>
            <ItemMenu icone={<ArrowDown size={20} aria-hidden />} desligado={i === r.B.length - 1} faz={fecha(() => fazer(gravar(mover(r.B, b.id, 1))))}>
              Descer
            </ItemMenu>
            <ItemMenu icone={<FoldVertical size={20} aria-hidden />} desligado={!i} faz={fecha(() => juntar(r, b))}>
              Juntar com o de cima
            </ItemMenu>
            <ItemMenu icone={<Pilcrow size={20} aria-hidden />} desligado={porParagrafo(texto.valor).length < 2} faz={fecha(() => corta(true))}>
              Um bloco para cada parágrafo
            </ItemMenu>
            <ItemMenu risco icone={<Trash2 size={20} aria-hidden />} faz={fecha(() => excluirBloco(b))}>
              Excluir bloco
            </ItemMenu>
          </ul>
        </Dialogo>
      )}
    </section>
  )
}

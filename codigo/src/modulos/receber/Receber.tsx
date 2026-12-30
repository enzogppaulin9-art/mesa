import { CircleCheck, Copy } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useAparelho } from '../../app/aparelho'
import { aviso } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { ir, trocar } from '../../app/rota'
import { ErroCopia, restaurar, type Lida } from '../../dados/copia'
import { lerRecado, pegar } from '../../dados/recado'
import { quantos } from '../../motor/texto'
import { Botao, Nada } from '../../ui/ui'
import { nomeDe, poeAberta } from '../paginas/arvore'

/** Guarda até a aba fechar o que chegou e ainda não foi para o banco. Sem espaço, segue sem guardar */
function espera(t?: string | null): string | null {
  try {
    if (t === undefined) return sessionStorage.getItem('chegou')
    if (t === null) sessionStorage.removeItem('chegou')
    else sessionStorage.setItem('chegou', t)
  } catch {}
  return null
}

/** Mostra o que chegou por um link, colado ou em arquivo, e guarda sem apagar nada do que já existe */
export function Receber({ arg }: { arg: string }) {
  const { instalado } = useAparelho()
  // O texto sai do endereço na hora e não fica no histórico. Se a página recarregar antes de guardar, ele volta
  const [{ l, erro, texto }] = useState<{ l: Lida | null; erro: string; texto: string }>(() => {
    const pronta = pegar()
    const t = arg || (pronta ? '' : (espera() ?? ''))
    if (arg) history.replaceState(null, '', '#/receber')
    if (pronta || !t) return { l: pronta, erro: '', texto: '' }
    try {
      const l = lerRecado(t)
      espera(t)
      return { l, erro: '', texto: t }
    } catch (e) {
      return { l: null, erro: e instanceof ErroCopia ? e.message : 'Não consegui ler o que chegou.', texto: '' }
    }
  })
  // Sair da tela sem guardar é desistir
  useEffect(() => () => void espera(null), [])
  const [fase, poe] = useState<'ver' | 'guardando' | 'pronto'>('ver')
  const D = l?.copia.dados
  const R = useMemo(() => {
    if (!D) return []
    const P = D.paginas.filter(p => !p.lixo)
    const ha = new Set(P.map(p => p.id))
    const linhas = new Map<string, number>()
    for (const x of D.linhas) if (!x.lixo) linhas.set(x.base, (linhas.get(x.base) ?? 0) + 1)
    const conta = (id: string): [number, number] => {
      const F = P.filter(p => p.pai === id)
      return F.reduce(([a, b], f) => (([c, d]) => [a + c + 1, b + d])(conta(f.id)), [0, linhas.get(id) ?? 0] as [number, number])
    }
    return P.filter(p => !p.pai || !ha.has(p.pai))
      .sort((a, b) => a.ordem - b.ordem)
      .map(p => ({ p, n: conta(p.id) }))
  }, [D])
  const outros = (D?.tarefas.length ?? 0) + (D?.entrada.length ?? 0)

  const guardar = async () => {
    if (!l) return
    poe('guardando')
    try {
      const n = await restaurar(l.copia, 'juntar', l.arquivos)
      espera(null)
      for (const { p, n: [filhas] } of R) if (filhas) poeAberta(p.id, true)
      if (instalado) {
        aviso(n ? 'Pronto. Está tudo aqui em Páginas.' : 'Já estava tudo aqui em Páginas.')
        return trocar('paginas')
      }
      poe('pronto')
    } catch (e) {
      console.error(e)
      aviso('Não consegui guardar. Nada mudou. Tente de novo.')
      poe('ver')
    }
  }
  if (!l)
    return (
      <>
        <Cabeca titulo="Receber" />
        <p role={erro ? 'alert' : undefined} className={erro ? 'font-semibold text-alerta' : 'text-ink2'}>
          {erro || 'Nada chegou por aqui.'}
        </p>
        <Botao className="mt-4" onClick={() => ir('importar')}>
          Trazer de outro jeito
        </Botao>
      </>
    )
  if (fase === 'pronto')
    return (
      <>
        <Cabeca titulo="Guardado" />
        <div className="max-w-2xl">
          <p className="flex items-center gap-2 text-lg font-semibold">
            <CircleCheck size={24} aria-hidden className="flex-none text-(--m1)" /> Agora abra a Mesa pelo ícone e toque em Páginas.
          </p>
          <Botao jeito="cheio" className="mt-4" onClick={() => ir('paginas')}>
            Ver aqui mesmo
          </Botao>
          {texto && (
            <>
              <h2 className="mt-8 mb-1 text-xl font-bold">Se não aparecerem no app</h2>
              <p>O app foi instalado por outro navegador. Toque em Copiar, abra a Mesa pelo ícone, vá em Páginas, Importar, e toque em Colar.</p>
              <Botao className="mt-3" onClick={() => navigator.clipboard.writeText(texto).then(() => aviso('Copiado. Agora abra a Mesa pelo ícone.'), () => aviso('O navegador não deixou copiar.'))}>
                <Copy size={18} aria-hidden /> Copiar
              </Botao>
            </>
          )}
        </div>
      </>
    )
  return (
    <>
      <Cabeca titulo="Chegou para a Mesa" />
      <div className="max-w-2xl">
        {R.length || outros ? (
          <ul>
            {R.map(({ p, n: [filhas, linhas] }) => (
              <li key={p.id} className="border-b border-linha py-2.5">
                <span className="block text-lg font-semibold wrap-anywhere">{nomeDe(p)}</span>
                <span className="block text-ink2">{[filhas && quantos(filhas, 'página dentro', 'páginas dentro'), linhas && quantos(linhas, 'linha', 'linhas')].filter(Boolean).join(', ') || 'Página'}</span>
              </li>
            ))}
            {outros > 0 && <li className="border-b border-linha py-2.5">{quantos(outros, 'item em Tarefas e Entrada', 'itens em Tarefas e Entrada')}</li>}
          </ul>
        ) : (
          <Nada>Não há nada para guardar.</Nada>
        )}
        {l.ruins > 0 && <p className="mt-3 text-alerta">{quantos(l.ruins, 'item está com defeito e fica', 'itens estão com defeito e ficam')} de fora.</p>}
        <p className="mt-4 text-ink2">Nada do que já está na Mesa some.</p>
        <Botao jeito="cheio" className="mt-4" disabled={fase === 'guardando' || (!R.length && !outros)} onClick={guardar}>
          {fase === 'guardando' ? 'Guardando…' : 'Guardar na Mesa'}
        </Botao>
      </div>
    </>
  )
}

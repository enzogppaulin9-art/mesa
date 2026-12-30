import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { aviso, fazer } from '../../app/avisos'
import { Cabeca } from '../../app/Cabeca'
import { DIAS_LIXO, apagarDeVez, noLixo, restaurarDoLixo } from '../../dados/lixeira'
import { quantos } from '../../motor/texto'
import { Botao, Dialogo, Lista, Nada } from '../../ui/ui'

export function Lixeira() {
  const L = useLiveQuery(noLixo, [])
  const [certeza, poe] = useState(false)
  if (!L) return null
  return (
    <>
      <Cabeca titulo="Lixeira" sobre={`O que você exclui fica aqui por ${DIAS_LIXO} dias.`}>
        {L.length > 0 && (
          <Botao jeito="risco" onClick={() => poe(true)}>
            Esvaziar
          </Botao>
        )}
      </Cabeca>
      <div className="max-w-3xl">
        {L.length ? (
          <Lista
            L={L}
            item={x => {
              const texto = x.tabela === 'tarefas' ? x.o.titulo : x.o.texto
              const resta = Math.max(0, DIAS_LIXO - Math.floor((Date.now() - x.o.lixo!) / 864e5))
              return (
                <li key={x.o.id} className="flex items-center gap-3 border-b border-linha py-2.5 last:border-0">
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 wrap-anywhere">{texto}</span>
                    <span className="block text-[14.5px] text-ink2">
                      {x.tabela === 'tarefas' ? 'Tarefa' : { nota: 'Nota', ideia: 'Ideia', despesa: 'Gasto' }[x.o.tipo]}, some em {quantos(resta, 'dia', 'dias')}
                    </span>
                  </span>
                  <Botao aria-label={`Restaurar ${texto.slice(0, 40)}`} onClick={() => fazer(restaurarDoLixo(x), 'Restaurado.')}>
                    Restaurar
                  </Botao>
                </li>
              )
            }}
          />
        ) : (
          <Nada>Vazia.</Nada>
        )}
      </div>
      {certeza && (
        <Dialogo titulo="Esvaziar a lixeira?" aoFechar={() => poe(false)}>
          <p>{quantos(L.length, 'item será apagado', 'itens serão apagados')} de vez. Isso não dá para desfazer.</p>
          <footer className="mt-5 flex justify-end gap-3">
            <Botao onClick={() => poe(false)}>Cancelar</Botao>
            <Botao
              className="bg-alerta! text-papel!"
              onClick={async () => {
                try {
                  await apagarDeVez(L)
                  aviso('Lixeira esvaziada.')
                } catch (e) {
                  console.error(e)
                  aviso('Não consegui esvaziar. Tente de novo.')
                } finally {
                  poe(false)
                }
              }}
            >
              Apagar de vez
            </Botao>
          </footer>
        </Dialogo>
      )}
    </>
  )
}

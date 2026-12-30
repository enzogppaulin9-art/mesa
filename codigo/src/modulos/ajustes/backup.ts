import { copiaFeita, montarCopia, nomeCopia } from '../../dados/copia'
import { copiaDoCaderno } from '../../elo/Moldura'

/** Monta o .zip, entrega ao navegador e devolve o que dizer à pessoa */
export async function salvarBackup(): Promise<string> {
  try {
    const cad = await copiaDoCaderno()
    const zip = await montarCopia(cad.zip ? new Uint8Array(await cad.zip.arrayBuffer()) : null)
    const u = URL.createObjectURL(zip)
    const a = Object.assign(document.createElement('a'), { href: u, download: nomeCopia() })
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(u), 60000)
    await copiaFeita()
    if (!cad.zip) return 'Backup salvo em Downloads, só com a Mesa.'
    return cad.faltou ? `Backup salvo em Downloads. Do Caderno, ${cad.faltou === 1 ? 'uma imagem ficou' : `${cad.faltou} imagens ficaram`} de fora.` : 'Backup salvo em Downloads, com o Caderno junto.'
  } catch (e) {
    console.error(e)
    return 'Não consegui montar o backup. Tente de novo.'
  }
}

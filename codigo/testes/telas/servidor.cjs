// Um Supabase de mentira para os testes de sincronização: as funções de verdade, em um Postgres local
// Precisa de PGLOCAL (a pasta com o módulo pg) e de um banco já criado com as funções do Caderno e servidor/mesa.sql
const { Client } = require(process.env.PGLOCAL || 'pg')
const REF = 'testetestetesteteste', CHAVE = 'sb_publishable_deTeste_123456789'
exports.REF = REF; exports.CHAVE = CHAVE
exports.servidor = async banco => {
  const c = () => new Client({ host: '127.0.0.1', port: +(process.env.PGPORTA || 5544), user: 'postgres', database: banco })
  const pg = c(), an = c(); await pg.connect(); await an.connect(); await an.query('set role anon')
  const sv = { pg, ligado: true, n: 0, corpos: [] }
  sv.rota = x => x.route(/supabase\.co/, async r => {
    const q = r.request(), H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
    if (!sv.ligado) return r.abort()
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: H })
    const f = /\/rpc\/(mesa|caderno)$/.exec(q.url())?.[1]; if (!f || q.headers().apikey !== CHAVE) return r.fulfill({ status: 404, headers: H, body: '{}' })
    const b = q.postDataJSON(); sv.n++; sv.corpos.push(q.postData())
    try { const z = await an.query(`select public.${f}($1,$2,$3) r`, [b.s, b.f, b.a]); await r.fulfill({ status: 200, headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify(z.rows[0].r) }) } catch (e) { await r.fulfill({ status: 500, headers: H, body: e.message }) }
  })
  sv.fim = async () => { await pg.end(); await an.end() }
  return sv
}
// Liga o Caderno de um aparelho simulado, como faz o código do caderno online
exports.ligarCaderno = (f, seg) => f.evaluate(async ([ref, chave, seg]) => { await Local.ligar({ ref, chave, seg, rev: 0 }); await Ponte.sinc(true); return Ponte.cod }, [REF, CHAVE, seg])
exports.criarCaderno = async (sv, seg) => { const { createHash } = require('crypto'), h = s => createHash('sha256').update(s).digest('hex'); await sv.pg.query('select caderno.liga($1)', [h(h('entrar:' + seg))]) }

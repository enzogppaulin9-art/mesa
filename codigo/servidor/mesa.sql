-- Sincronização da Mesa. Mora no mesmo projeto do Caderno, em um esquema só dela.
-- O servidor só vê nomes embaralhados e textos cifrados; a chave existe apenas nos aparelhos.
-- Pedidos e respostas são só letras, números e + / = _ . : , ; | @ -
create schema if not exists mesa;
revoke all on schema mesa from public, anon, authenticated;

create table mesa.chave (um boolean primary key default true check (um), h text not null, rev bigint not null default 0, era text not null, desde timestamptz not null default now());
-- Só a versão de agora: cada aparelho guarda o que precisa para juntar
create table mesa.itens (k text collate "C" primary key, rev bigint not null, v text not null, em timestamptz not null default now());
create index itens_rev on mesa.itens (rev);
create table mesa.arq (id text not null, i int not null, de int not null, t text not null, primary key (id, i));
create table mesa.aparelhos (ap text primary key, tipo text not null default '', visto timestamptz not null default now());
alter table mesa.chave enable row level security;
alter table mesa.itens enable row level security;
alter table mesa.arq enable row level security;
alter table mesa.aparelhos enable row level security;

create function mesa.pede(f text, a text) returns text language plpgsql set search_path = '' as $$
declare c mesa.chave; p text[] := string_to_array(a, '|'); alvo bigint; ini bigint; lim int; n bigint; r text; m boolean;
begin
  select * into c from mesa.chave;

  if f = 'le' then
    -- aparelho|tipo|desde|até|depois do nome|tamanho → até|falta mais|era|k,v;k,v
    ini := p[3]::bigint; alvo := case when p[4]::bigint between 1 and c.rev then p[4]::bigint else c.rev end; lim := least(greatest(p[6]::int, 1), 3000000);
    if p[5] = '' then
      insert into mesa.aparelhos (ap, tipo) values (left(p[1], 40), left(p[2], 20)) on conflict (ap) do update set tipo = excluded.tipo, visto = now();
    end if;
    -- O que mudar no meio da leitura ganha uma versão maior e vem na próxima
    with d as (select x.k, x.v, octet_length(x.v) + 50 as b, sum(octet_length(x.v) + 50) over (order by x.k) as s from mesa.itens x where x.rev > ini and x.rev <= alvo and x.k > p[5])
    select string_agg(d.k || ',' || d.v, ';' order by d.k) filter (where d.s - d.b < lim), coalesce(bool_or(d.s - d.b >= lim), false) into r, m from d;
    return alvo || '|' || m::int || '|' || c.era || '|' || coalesce(r, '');

  elsif f = 'poe' then
    -- versão em que se baseou|k,v;k,v. Se alguém mandou algo antes, recusa: quem pediu junta e manda de novo
    select * into c from mesa.chave for update;
    if c.rev <> p[1]::bigint then return 'mudou|' || c.rev; end if;
    if pg_catalog.pg_database_size(pg_catalog.current_database()) > 450000000 then return 'erro|cheio'; end if;
    if exists (select 1 from unnest(string_to_array(p[2], ';')) x where x !~ '^[rp]/[0-9a-f]{32},[A-Za-z0-9+/=]+$') then return 'erro|pedido'; end if;
    n := c.rev + 1;
    insert into mesa.itens (k, rev, v) select distinct on (split_part(x, ',', 1)) split_part(x, ',', 1), n, split_part(x, ',', 2) from unnest(string_to_array(p[2], ';')) x
      on conflict (k) do update set rev = excluded.rev, v = excluded.v, em = now();
    update mesa.chave set rev = n where um;
    return 'ok|' || n;

  elsif f = 'peds' then
    -- os pedidos ao Claude, para o caderno online: desde|tamanho → versão|k,v;k,v (os mais novos que couberem)
    ini := p[1]::bigint; lim := least(greatest(p[2]::int, 1), 3000000);
    select string_agg(x.k || ',' || x.v, ';') into r from (
      select i.k, i.v, sum(octet_length(i.v) + 50) over (order by i.rev desc, i.k) as s from mesa.itens i where i.k like 'p/%' and i.rev > ini
    ) x where x.s <= lim;
    return c.rev || '|' || coalesce(r, '');

  elsif f = 'arqs' then
    -- quais arquivos já estão inteiros aqui → total|id;id
    select string_agg(x.id, ';'), coalesce(sum(x.s), 0) into r, n from (select g.id, sum(octet_length(g.t)) as s from mesa.arq g group by g.id, g.de having count(*) = g.de) x;
    return n || '|' || coalesce(r, '');

  elsif f = 'arq_le' then
    select g.de || '|' || g.t into r from mesa.arq g where g.id = p[1] and g.i = p[2]::int;
    return coalesce(r, '0|');

  elsif f = 'arq_poe' then
    if p[1] !~ '^[0-9a-f]{32}$' or length(p[4]) > 3000000 or p[3]::int not between 1 and 40 or p[2]::int not between 0 and p[3]::int - 1 then return 'erro|pedido'; end if;
    if pg_catalog.pg_database_size(pg_catalog.current_database()) > 350000000 then return 'erro|cheio'; end if;
    delete from mesa.arq g where g.id = p[1] and g.de <> p[3]::int;
    insert into mesa.arq (id, i, de, t) values (p[1], p[2]::int, p[3]::int, p[4]) on conflict (id, i) do update set t = excluded.t;
    return 'ok';

  elsif f = 'arq_tira' then
    delete from mesa.arq g where g.id = any (string_to_array(p[1], ';'));
    return 'ok';

  elsif f = 'quem' then
    select string_agg(x.ap || ',' || x.tipo || ',' || round(extract(epoch from x.visto)), ';' order by x.visto desc) into r from mesa.aparelhos x;
    return pg_catalog.pg_database_size(pg_catalog.current_database()) || '|' || coalesce(r, '');

  elsif f = 'sai' then
    delete from mesa.aparelhos x where x.ap = p[1];
    return 'ok';

  elsif f = 'apaga' then
    truncate mesa.chave, mesa.itens, mesa.arq, mesa.aparelhos;
    return 'ok';
  end if;
  return 'erro|pedido';
end $$;

-- A única porta. Sem a chave certa, não faz nada
create function public.mesa(s text, f text, a text) returns text language plpgsql security definer set search_path = '' as $$
declare quem text; c mesa.chave; p text[];
begin
  if s is null or length(s) > 200 then return 'CAD1|erro|chave|FIM'; end if;
  if a is null or a ~ '[^A-Za-z0-9+/=_.:,;|@-]' then return 'CAD1|erro|pedido|FIM'; end if;
  quem := encode(sha256(convert_to(s, 'UTF8')), 'hex');
  if f = 'liga' then
    -- Quem já tem a chave do Caderno cria a cópia da Mesa: resumo da entrada|1 para trocar uma cópia que já existe
    if not exists (select 1 from caderno.chave x where x.h = quem) then return 'CAD1|erro|chave|FIM'; end if;
    p := string_to_array(a, '|');
    if p[1] !~ '^[0-9a-f]{64}$' then return 'CAD1|erro|pedido|FIM'; end if;
    select * into c from mesa.chave;
    if c.h = p[1] then return 'CAD1|ok|FIM'; end if;
    if c.h is not null and p[2] is distinct from '1' then return 'CAD1|erro|outra|FIM'; end if;
    truncate mesa.chave, mesa.itens, mesa.arq, mesa.aparelhos;
    insert into mesa.chave (h, era) values (p[1], substr(md5(random()::text || clock_timestamp()::text), 1, 10));
    return 'CAD1|ok|FIM';
  end if;
  if not exists (select 1 from mesa.chave x where x.h = quem) then return 'CAD1|erro|chave|FIM'; end if;
  return 'CAD1|' || mesa.pede(f, a) || '|FIM';
end $$;

revoke all on all functions in schema mesa from public, anon, authenticated;
revoke all on function public.mesa(text, text, text) from public, authenticated;
grant execute on function public.mesa(text, text, text) to anon;

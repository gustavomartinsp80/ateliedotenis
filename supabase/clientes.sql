-- Ateliê do Tênis · cadastro de clientes compartilhado entre as lojas
-- Guardado em docs com path 'clientes/<celular só com números>'. Ninguém lista a base inteira pelo app:
-- atendente e administrador consultam um celular por vez e o cadastro é atualizado ao salvar a OS.

create or replace function public.buscar_cliente(p_tel text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t text := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g'); r jsonb;
begin
  if public.meu_papel() not in ('dono', 'atendente') then raise exception 'sem permissão' using errcode = '42501'; end if;
  if length(t) < 10 then return null; end if;
  select data into r from public.docs where path = 'clientes/' || t;
  return r;
end $$;

create or replace function public.salvar_cliente(p_tel text, p_nome text, p_cpf text, p_email text, p_data date, p_unidade text) returns void
language plpgsql security definer set search_path = public as $$
declare
  t text := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g');
  c text := regexp_replace(coalesce(p_cpf, ''), '\D', '', 'g');
  e text := lower(btrim(coalesce(p_email, '')));
  n text := btrim(coalesce(p_nome, ''));
  d date := coalesce(p_data, (now() at time zone 'America/Fortaleza')::date);
  novo jsonb;
begin
  if not (public.meu_papel() = 'dono' or (public.meu_papel() = 'atendente' and p_unidade = public.minha_unidade())) then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  if length(t) < 10 or length(t) > 13 or length(n) < 2 then raise exception 'dados do cliente incompletos'; end if;
  if c <> '' and length(c) not in (11, 14) then c := ''; end if;
  if e <> '' and e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then e := ''; end if;
  novo := jsonb_build_object('tel', t, 'nome', left(n, 120), 'primeira', d::text, 'ultima', d::text, 'qtd', 1, 'unidadePrimeira', p_unidade)
          || case when c <> '' then jsonb_build_object('cpf', c) else '{}'::jsonb end
          || case when e <> '' then jsonb_build_object('email', left(e, 160)) else '{}'::jsonb end;
  insert into public.docs (path, col, data) values ('clientes/' || t, 'clientes', novo)
  on conflict (path) do update set data = public.docs.data
      || jsonb_build_object('nome', left(n, 120),
                            'ultima', greatest(coalesce(public.docs.data->>'ultima', d::text), d::text),
                            'primeira', least(coalesce(public.docs.data->>'primeira', d::text), d::text),
                            'qtd', coalesce((public.docs.data->>'qtd')::int, 0) + 1)
      || case when c <> '' then jsonb_build_object('cpf', c) else '{}'::jsonb end
      || case when e <> '' then jsonb_build_object('email', left(e, 160)) else '{}'::jsonb end;
end $$;

revoke all on function public.buscar_cliente(text), public.salvar_cliente(text, text, text, text, date, text) from public, anon;
grant execute on function public.buscar_cliente(text), public.salvar_cliente(text, text, text, text, date, text) to authenticated;

-- carga inicial a partir das OS já registradas (pode rodar de novo: recalcula tudo)
insert into public.docs (path, col, data)
select 'clientes/' || tel, 'clientes',
       jsonb_build_object('tel', tel, 'nome', nome, 'primeira', primeira, 'ultima', ultima, 'qtd', qtd, 'unidadePrimeira', unid)
       || case when cpf is not null then jsonb_build_object('cpf', cpf) else '{}'::jsonb end
from (
  select o.data->'cliente'->>'tel' as tel,
         (array_agg(o.data->'cliente'->>'nome' order by o.data->>'entrada' desc))[1] as nome,
         min(o.data->>'entradaYmd') as primeira,
         max(o.data->>'entradaYmd') as ultima,
         count(*) as qtd,
         (array_agg(o.data->>'unidade' order by o.data->>'entrada'))[1] as unid,
         (array_agg(regexp_replace(o.data->'nf'->>'doc', '\D', '', 'g') order by o.data->>'entrada' desc)
            filter (where length(regexp_replace(coalesce(o.data->'nf'->>'doc', ''), '\D', '', 'g')) in (11, 14)))[1] as cpf
  from public.docs o
  where o.col = 'os' and coalesce(o.data->>'status', '') <> 'cancelada'
    and length(coalesce(o.data->'cliente'->>'tel', '')) >= 10
  group by 1
) x
on conflict (path) do update set data = excluded.data;

select count(*) as clientes_na_base from public.docs where col = 'clientes';

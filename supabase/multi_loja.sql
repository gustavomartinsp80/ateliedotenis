-- Ateliê do Tênis · uma pessoa em várias lojas (20/12/2026). Pode rodar de novo.
-- Atendente: vê e abre OS só nas lojas marcadas. Gerente: sem lojas marcadas vê todas; com lojas, fica só nelas.
alter table public.perfis add column if not exists unidades text[] not null default '{}';
alter table public.pre_cadastro add column if not exists unidades text[] not null default '{}';
update public.perfis set unidades = array[unidade] where unidade is not null and cardinality(unidades) = 0;

-- "unidade" continua existindo (primeira loja) para o que já usa esse campo
create or replace function public.perfis_lojas() returns trigger language plpgsql set search_path = public as $$
begin
  if new.unidades is null then new.unidades := '{}'; end if;
  if tg_op = 'UPDATE' and new.unidade is distinct from old.unidade and new.unidades = old.unidades then
    new.unidades := case when new.unidade is null then '{}' else array[new.unidade] end;
  end if;
  if tg_op = 'INSERT' and cardinality(new.unidades) = 0 and new.unidade is not null then new.unidades := array[new.unidade]; end if;
  new.unidade := new.unidades[1];
  return new;
end $$;
drop trigger if exists perfis_lojas on public.perfis;
create trigger perfis_lojas before insert or update of unidade, unidades on public.perfis for each row execute function public.perfis_lojas();
revoke execute on function public.perfis_lojas() from public, anon, authenticated;

create or replace function public.minhas_unidades() returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce((select case when cardinality(unidades) > 0 then unidades when unidade is not null then array[unidade] else '{}'::text[] end
                     from public.perfis where id = auth.uid()), '{}'::text[])
$$;
revoke execute on function public.minhas_unidades() from public, anon;
grant execute on function public.minhas_unidades() to authenticated;
create or replace function public.minha_unidade() returns text
language sql stable security definer set search_path = public as $$ select (public.minhas_unidades())[1] $$;

-- gerente: sem lojas = todas; com lojas = só elas (cadastros sem loja, como clientes e configurações, continuam visíveis)
create or replace function public.gerente_alcanca(u text) returns boolean
language sql stable security definer set search_path = public as $$
  select cardinality(public.minhas_unidades()) = 0 or u is null or u = any(public.minhas_unidades())
$$;
revoke execute on function public.gerente_alcanca(text) from public, anon;
grant execute on function public.gerente_alcanca(text) to authenticated;

drop policy if exists docs_select on public.docs;
create policy docs_select on public.docs for select to authenticated using (
  public.meu_papel() in ('dono','contador')
  or (public.meu_papel() = 'gerente' and public.gerente_alcanca(unidade))
  or (public.meu_papel() = 'central' and col in ('os','cfg','unidades','servicos','marcas','seq'))
  or (public.meu_papel() = 'atendente' and (
        col in ('cfg','unidades','servicos','marcas')
        or (unidade = any(public.minhas_unidades()) and col <> 'equipe' and col <> 'fechsem' and col <> 'prod'
            and not (col = 'desp' and (path like 'desp/fs-%' or coalesce(data->>'origem','') = 'fechsem' or coalesce(data->>'cat','') = 'Pessoal' and coalesce(data->>'origem','') <> 'caixa'))))));

drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated with check (
  public.meu_papel() = 'dono'
  or (public.meu_papel() = 'gerente' and col in ('os','vendas','desp','marcas','prod','fechsem') and public.gerente_alcanca(unidade))
  or (public.meu_papel() = 'atendente' and col in ('os','vendas','desp') and unidade = any(public.minhas_unidades()))
  or (public.meu_papel() in ('atendente','central') and col = 'marcas'));

drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated
  using (
    public.meu_papel() = 'dono'
    or (public.meu_papel() = 'gerente' and col in ('os','vendas','desp','marcas','prod','fechsem') and public.gerente_alcanca(unidade))
    or (public.meu_papel() = 'atendente' and col in ('os','vendas','desp') and unidade = any(public.minhas_unidades()))
    or (public.meu_papel() = 'central' and col = 'os'))
  with check (
    public.meu_papel() = 'dono'
    or (public.meu_papel() = 'gerente' and col in ('os','vendas','desp','marcas','prod','fechsem') and public.gerente_alcanca(unidade))
    or (public.meu_papel() = 'atendente' and col in ('os','vendas','desp') and unidade = any(public.minhas_unidades()))
    or (public.meu_papel() = 'central' and col = 'os'));

-- número de OS
create or replace function public.proximo_numero(p_unidade text) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; p text := coalesce(public.meu_papel(), '');
begin
  if not (p = 'dono' or (p = 'gerente' and public.gerente_alcanca(p_unidade)) or (p = 'atendente' and p_unidade = any(public.minhas_unidades()))) then
    raise exception 'sem permissão para abrir OS nesta unidade' using errcode = '42501'; end if;
  if not exists (select 1 from public.docs where path = 'unidades/' || p_unidade) then raise exception 'unidade inexistente'; end if;
  insert into public.docs(path, data) values ('seq/' || p_unidade, '{"proximo":1}'::jsonb) on conflict (path) do nothing;
  update public.docs set data = jsonb_build_object('proximo', coalesce((data->>'proximo')::int, 1) + 1)
   where path = 'seq/' || p_unidade returning (data->>'proximo')::int - 1 into n;
  return n;
end $$;

-- cadastro de cliente: a atendente grava nas lojas dela
do $$
declare def text;
begin
  select pg_get_functiondef(oid) into def from pg_proc where proname = 'salvar_cliente' and pronamespace = 'public'::regnamespace;
  if def like '%p_unidade = public.minha_unidade()%' then
    execute replace(def, 'p_unidade = public.minha_unidade()', 'p_unidade = any(public.minhas_unidades())');
  end if;
end $$;

-- conta nova já nasce com as lojas do pré-cadastro
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare pc public.pre_cadastro;
begin
  perform pg_advisory_xact_lock(424242);
  select * into pc from public.pre_cadastro where lower(email) = lower(new.email);
  if pc.email is null and exists (select 1 from public.perfis where papel = 'dono') then
    raise exception 'Cadastro fechado: peça ao administrador do Ateliê para criar seu acesso.' using errcode = '42501';
  end if;
  insert into public.perfis(id, email, nome, papel, unidade, unidades, precisa_trocar)
  values (new.id, new.email,
          coalesce(pc.nome, new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)),
          coalesce(pc.papel, case when not exists (select 1 from public.perfis where papel = 'dono') then 'dono' end),
          pc.unidade,
          coalesce(nullif(pc.unidades, '{}'), case when pc.unidade is not null then array[pc.unidade] else '{}' end),
          pc.email is not null)
  on conflict (id) do nothing;
  if pc.email is not null then delete from public.pre_cadastro where lower(email) = lower(new.email); end if;
  return new;
end $$;
revoke execute on function public.novo_usuario() from public, anon, authenticated;

select count(*) filter (where cardinality(unidades) > 0) as com_lojas from public.perfis;

-- Ateliê do Tênis · correções do teste de invasão (19/12/2026). Pode rodar de novo.

-- 1) Conta sem função (qualquer pessoa que se cadastra) passava nas checagens porque NULL "not in (...)" não é verdadeiro.
create or replace function public.buscar_cliente(p_tel text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t text := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g'); r jsonb;
begin
  if coalesce(public.meu_papel(), '') not in ('dono','gerente','atendente') then raise exception 'sem permissão' using errcode = '42501'; end if;
  if length(t) < 10 then return null; end if;
  select data into r from public.docs where path = 'clientes/' || t;
  return r;
end $$;

create or replace function public.proximo_numero(p_unidade text) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; p text := coalesce(public.meu_papel(), '');
begin
  if not (p in ('dono','gerente') or (p = 'atendente' and public.minha_unidade() = p_unidade)) then
    raise exception 'sem permissão para abrir OS nesta unidade' using errcode = '42501'; end if;
  if not exists (select 1 from public.docs where path = 'unidades/' || p_unidade) then raise exception 'unidade inexistente'; end if;
  insert into public.docs(path, data) values ('seq/' || p_unidade, '{"proximo":1}'::jsonb) on conflict (path) do nothing;
  update public.docs set data = jsonb_build_object('proximo', coalesce((data->>'proximo')::int, 1) + 1)
   where path = 'seq/' || p_unidade returning (data->>'proximo')::int - 1 into n;
  return n;
end $$;

-- salvar_cliente: mesma correção, sem mudar o resto da função
do $$
declare def text; velho text := 'if not (public.meu_papel() in (''dono'',''gerente'') or (public.meu_papel() = ''atendente''';
begin
  select pg_get_functiondef(oid) into def from pg_proc where proname = 'salvar_cliente' and pronamespace = 'public'::regnamespace;
  if def like '%' || velho || '%' then
    execute replace(def, velho, 'if not (coalesce(public.meu_papel(), '''') in (''dono'',''gerente'') or (coalesce(public.meu_papel(), '''') = ''atendente''');
  end if;
end $$;

-- 2) OS: só o administrador muda loja, número, data de entrada ou marca de "em papel"
create or replace function public.os_protege() returns trigger language plpgsql set search_path = public as $$
declare i int; n int;
begin
  if new.col <> 'os' then return new; end if;
  if auth.uid() is null then return new; end if; -- manutenção direta no banco
  if public.meu_papel() = 'dono' then return new; end if;
  if tg_op = 'INSERT' then
    if new.data->>'status' = 'cancelada' or new.data ? 'cancel' or coalesce(new.data->'cancelPedido'->>'decisao','') <> '' then
      raise exception 'Só um administrador pode cancelar OS.'; end if;
    return new;
  end if;
  if (new.data->'unidade') is distinct from (old.data->'unidade') or (new.data->'num') is distinct from (old.data->'num')
     or (new.data->'numFmt') is distinct from (old.data->'numFmt') or (new.data->'entrada') is distinct from (old.data->'entrada')
     or (new.data->'entradaYmd') is distinct from (old.data->'entradaYmd') or (new.data->'importada') is distinct from (old.data->'importada') then
    raise exception 'Só um administrador pode mudar a loja, o número ou a data de entrada da OS.'; end if;
  if (new.data->>'status') is distinct from (old.data->>'status') and ('cancelada' in (new.data->>'status', old.data->>'status')) then
    raise exception 'Só um administrador pode cancelar ou reabrir OS.'; end if;
  if (new.data->'cancel') is distinct from (old.data->'cancel') then raise exception 'Só um administrador pode cancelar OS.'; end if;
  if new.data->'cancelPedido'->>'decisao' is not null and (new.data->'cancelPedido'->>'decisao') is distinct from (old.data->'cancelPedido'->>'decisao') then
    raise exception 'Só um administrador pode aprovar ou recusar cancelamento.'; end if;
  if (new.data->'total') is distinct from (old.data->'total') or (new.data->'subtotal') is distinct from (old.data->'subtotal')
     or (new.data->'desconto') is distinct from (old.data->'desconto') or (new.data->'motivoDesc') is distinct from (old.data->'motivoDesc') then
    raise exception 'Só um administrador pode alterar valores da OS.'; end if;
  n := coalesce(jsonb_array_length(old.data->'pagamentos'),0);
  for i in 0..n-1 loop
    if (new.data->'pagamentos'->i) is distinct from (old.data->'pagamentos'->i) then
      raise exception 'Pagamento já registrado só pode ser alterado por um administrador.'; end if;
  end loop;
  if (select jsonb_agg(x->'servicos' order by x->>'id') from jsonb_array_elements(new.data->'itens') x)
     is distinct from (select jsonb_agg(x->'servicos' order by x->>'id') from jsonb_array_elements(old.data->'itens') x) then
    raise exception 'Só um administrador pode alterar serviços ou preços da OS.'; end if;
  return new;
end $$;

-- 3) Leitura: cada função vê só o que precisa
--    central: OS e cadastros de apoio (sem clientes, financeiro, equipe e caixa)
--    atendente: a própria loja, sem os pagamentos da equipe
drop policy if exists docs_select on public.docs;
create policy docs_select on public.docs for select to authenticated using (
  public.meu_papel() in ('dono','gerente','contador')
  or (public.meu_papel() = 'central' and col in ('os','cfg','unidades','servicos','marcas','seq'))
  or (public.meu_papel() = 'atendente' and (
        col in ('cfg','unidades','servicos','marcas')
        or (unidade = public.minha_unidade() and col <> 'equipe' and col <> 'fechsem' and col <> 'prod'
            and not (col = 'desp' and (path like 'desp/fs-%' or coalesce(data->>'origem','') = 'fechsem' or coalesce(data->>'cat','') = 'Pessoal' and coalesce(data->>'origem','') <> 'caixa'))))));

-- 4) Permissões que nem o sistema usa (TRUNCATE ignora as regras de acesso)
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
revoke all on public.alertas from anon;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;

-- 5) Funções internas: ninguém chama direto pelo app
revoke execute on function public.quem_alerta(uuid, text) from public, anon, authenticated;
revoke execute on function public.alerta_para_sino() from public, anon, authenticated;
revoke execute on function public.alerta_visto_sino() from public, anon, authenticated;
revoke execute on function public.os_protege() from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.quem_alerta(uuid, text), public.alerta_para_sino(), public.alerta_visto_sino(), public.os_protege() from authenticated;
alter default privileges in schema public revoke execute on functions from public, anon;

select 'ok' as seguranca2;

-- 7) Funções de gatilho não são chamadas pelo app: ninguém executa direto; caminho de busca fixo
do $$ declare f record; begin
  for f in select p.oid::regprocedure as fn from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prorettype = 'trigger'::regtype loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.fn);
  end loop;
end $$;
alter function public.docs_antes() set search_path = public;
alter function public.jsonb_diff(jsonb, jsonb) set search_path = public;
alter function public.rede_ip(text) set search_path = public;

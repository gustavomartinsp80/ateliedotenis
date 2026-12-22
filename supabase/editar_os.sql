-- Ateliê do Tênis · editar OS, estorno de venda e nº do talão (22/12/2026). Pode rodar de novo.
-- 1) OS: atendente/gerente podem corrigir dados e INCLUIR serviços; tirar serviço, mudar preço ou baixar o total só o administrador.
create or replace function public.os_protege() returns trigger language plpgsql set search_path = public as $$
declare i int; n int; tot numeric;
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
  if (new.data->'desconto') is distinct from (old.data->'desconto') or (new.data->'motivoDesc') is distinct from (old.data->'motivoDesc') then
    raise exception 'Só um administrador pode alterar o desconto da OS.'; end if;
  n := coalesce(jsonb_array_length(old.data->'pagamentos'),0);
  for i in 0..n-1 loop
    if (new.data->'pagamentos'->i) is distinct from (old.data->'pagamentos'->i) then
      raise exception 'Pagamento já registrado só pode ser alterado por um administrador.'; end if;
  end loop;
  -- Editar OS: quem não é administrador só pode INCLUIR serviços (nunca tirar, nem mudar preço, nem reduzir o total)
  if (new.data->'total') is distinct from (old.data->'total') or (new.data->'subtotal') is distinct from (old.data->'subtotal')
     or (select jsonb_agg(x->'servicos' order by x->>'id') from jsonb_array_elements(new.data->'itens') x)
        is distinct from (select jsonb_agg(x->'servicos' order by x->>'id') from jsonb_array_elements(old.data->'itens') x) then
    if (select jsonb_agg(x->>'id' order by x->>'id') from jsonb_array_elements(new.data->'itens') x)
       is distinct from (select jsonb_agg(x->>'id' order by x->>'id') from jsonb_array_elements(old.data->'itens') x) then
      raise exception 'Só um administrador pode incluir ou tirar pares de uma OS já lançada.'; end if;
    if exists (select 1 from jsonb_array_elements(old.data->'itens') oi join jsonb_array_elements(new.data->'itens') ni on ni->>'id' = oi->>'id'
               where not ((ni->'servicos') @> (oi->'servicos')) or jsonb_array_length(ni->'servicos') < jsonb_array_length(oi->'servicos')) then
      raise exception 'Só um administrador pode tirar serviços ou mudar preços da OS.'; end if;
    if exists (select 1 from jsonb_array_elements(new.data->'itens') ni, jsonb_array_elements(ni->'servicos') sv
               where jsonb_typeof(sv->'preco') <> 'number' or (sv->>'preco')::numeric < 0) then
      raise exception 'Preço de serviço inválido.'; end if;
    tot := (select coalesce(sum((sv->>'preco')::numeric),0) from jsonb_array_elements(new.data->'itens') ni, jsonb_array_elements(ni->'servicos') sv);
    if (new.data->>'subtotal')::numeric is distinct from tot
       or (new.data->>'total')::numeric is distinct from tot - coalesce((new.data->>'desconto')::numeric,0) then
      raise exception 'Os valores da OS não conferem com os serviços.'; end if;
    if (new.data->>'total')::numeric < (old.data->>'total')::numeric then
      raise exception 'Só um administrador pode reduzir o valor da OS.'; end if;
  end if;
  -- histórico de alterações: só acrescenta
  n := coalesce(jsonb_array_length(old.data->'edHist'),0);
  if coalesce(jsonb_array_length(new.data->'edHist'),0) < n then raise exception 'O histórico de alterações não pode ser apagado.'; end if;
  for i in 0..n-1 loop
    if (new.data->'edHist'->i) is distinct from (old.data->'edHist'->i) then raise exception 'O histórico de alterações não pode ser editado.'; end if;
  end loop;
  return new;
end $$;
revoke execute on function public.os_protege() from public, anon, authenticated;
-- garante o gatilho (sem duplicar se já existir com outro nome)
do $$ begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.docs'::regclass and tgfoid = 'public.os_protege'::regproc and not tgisinternal) then
    create trigger os_protege before insert or update on public.docs for each row execute function public.os_protege();
  end if;
end $$;

-- 2) Venda no balcão: depois de registrada só pode ser estornada (com motivo). Atendente e gerente só no mesmo dia.
create or replace function public.vendas_protege() returns trigger language plpgsql set search_path = public as $$
begin
  if new.col <> 'vendas' or tg_op <> 'UPDATE' then return new; end if;
  if auth.uid() is null or public.meu_papel() = 'dono' then return new; end if;
  if (old.data - 'estorno') is distinct from (new.data - 'estorno') then raise exception 'Venda registrada não pode ser alterada; use Estornar.'; end if;
  if old.data ? 'estorno' then
    if (new.data->'estorno') is distinct from (old.data->'estorno') then raise exception 'Esta venda já foi estornada.'; end if;
    return new; end if;
  if new.data ? 'estorno' then
    if length(trim(coalesce(new.data->'estorno'->>'motivo',''))) < 3 then raise exception 'Informe o motivo do estorno.'; end if;
    if (new.data->'estorno'->>'por') is distinct from auth.uid()::text then raise exception 'Estorno inválido.'; end if;
    if old.data->>'data' <> to_char(now() at time zone 'America/Fortaleza','YYYY-MM-DD') then
      raise exception 'Só um administrador pode estornar venda de outro dia.'; end if;
  end if;
  return new;
end $$;
revoke execute on function public.vendas_protege() from public, anon, authenticated;
drop trigger if exists vendas_protege on public.docs;
create trigger vendas_protege before update on public.docs for each row execute function public.vendas_protege();
select 'ok' as editar_os;

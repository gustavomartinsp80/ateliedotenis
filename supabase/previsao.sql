-- Mudar previsão de entrega com motivo obrigatório (20/12/2026)
-- Para quem não é administrador: mudar a previsão de um par só vale se o mesmo
-- salvamento acrescentar uma linha em prevHist com a nova data, motivo e autor.
-- O histórico de mudanças não pode ser apagado nem editado. A central e o contador não mudam previsão.
create or replace function public.os_previsao_protege() returns trigger language plpgsql security definer set search_path = public as $$
declare it jsonb; ant jsonb; nh int; oh int; ult jsonb; i int; k int;
begin
  if new.col <> 'os' or tg_op <> 'UPDATE' then return new; end if;
  if auth.uid() is null then return new; end if;
  for k in 0..coalesce(jsonb_array_length(new.data->'itens'),0)-1 loop
    it := new.data->'itens'->k; ant := old.data->'itens'->k;
    if ant is null then continue; end if;
    nh := coalesce(jsonb_array_length(it->'prevHist'),0); oh := coalesce(jsonb_array_length(ant->'prevHist'),0);
    if nh < oh then raise exception 'O histórico de mudanças da previsão não pode ser alterado.'; end if;
    for i in 0..oh-1 loop
      if (it->'prevHist'->i) is distinct from (ant->'prevHist'->i) then raise exception 'O histórico de mudanças da previsão não pode ser alterado.'; end if;
    end loop;
    if (it->>'prev') is distinct from (ant->>'prev') then
      if public.meu_papel() = 'dono' then continue; end if;
      if public.meu_papel() not in ('atendente','gerente') then raise exception 'Sem permissão para mudar a previsão de entrega.'; end if;
      ult := it->'prevHist'->(nh-1);
      if nh <> oh + 1 or ult is null or (ult->>'para') is distinct from (it->>'prev') or (ult->>'de') is distinct from (ant->>'prev')
         or length(trim(coalesce(ult->>'motivo',''))) < 3 or (ult->>'por') is distinct from auth.uid()::text then
        raise exception 'Para mudar a previsão é preciso informar o motivo.'; end if;
      if (it->>'prev') < to_char(now() at time zone 'America/Fortaleza','YYYY-MM-DD') then
        raise exception 'A nova previsão não pode ser antes de hoje.'; end if;
    elsif nh <> oh then raise exception 'Histórico de previsão sem mudança de data.';
    end if;
  end loop;
  return new;
end $$;
revoke execute on function public.os_previsao_protege() from public, anon, authenticated;
drop trigger if exists os_previsao_protege on public.docs;
create trigger os_previsao_protege before update on public.docs for each row execute function public.os_previsao_protege();
select 'ok' as previsao;

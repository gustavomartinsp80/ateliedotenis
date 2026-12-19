-- Ateliê do Tênis · sino de notificações (caixa de entrada por pessoa) e gatilhos
-- Rode inteiro no SQL Editor. Pode ser rodado de novo sem problema.

-- ===================== notificações =====================
create table if not exists public.notificacoes (
  id bigint generated always as identity primary key,
  usuario uuid not null references auth.users(id) on delete cascade,
  tipo text not null,            -- prazo, pronto, transito, desp, fechamento, seguranca
  nivel int not null default 1,  -- 2 = escalado
  titulo text not null,
  texto text,
  link text,                     -- os:<id> ou #tela
  chave text not null,           -- evita repetir o mesmo aviso para a mesma pessoa
  criado timestamptz not null default now(),
  lida_em timestamptz,
  resolvida boolean not null default false,  -- marcada como lida porque o problema foi resolvido
  push_em timestamptz,
  unique (usuario, chave));
create index if not exists notificacoes_usuario_idx on public.notificacoes(usuario, lida_em, criado desc);
create index if not exists notificacoes_push_idx on public.notificacoes(push_em) where push_em is null;
alter table public.notificacoes enable row level security;
drop policy if exists notif_propria on public.notificacoes;
create policy notif_propria on public.notificacoes for select to authenticated using (usuario = auth.uid());
revoke all on public.notificacoes from anon, authenticated;
grant select on public.notificacoes to authenticated;
grant all on public.notificacoes to service_role;

-- quais tipos cada pessoa NÃO quer receber no celular (no sino aparecem sempre)
create table if not exists public.notif_prefs (
  usuario uuid primary key references auth.users(id) on delete cascade,
  sem_push text[] not null default '{}',
  atualizado timestamptz not null default now());
alter table public.notif_prefs enable row level security;
drop policy if exists prefs_propria on public.notif_prefs;
create policy prefs_propria on public.notif_prefs for all to authenticated using (usuario = auth.uid()) with check (usuario = auth.uid());
revoke all on public.notif_prefs from anon;
grant select, insert, update on public.notif_prefs to authenticated;
grant all on public.notif_prefs to service_role;

-- marcar como lida: uma lista de ids ou todas. Notificação de segurança lida marca o alerta como visto.
create or replace function public.marcar_notif(p_ids bigint[] default null, p_todas boolean default false)
returns int language plpgsql security definer set search_path = public as $$
declare n int; al bigint[];
begin
  if auth.uid() is null then raise exception 'não autorizado'; end if;
  with u as (
    update notificacoes set lida_em = now()
     where usuario = auth.uid() and lida_em is null and (p_todas or id = any(coalesce(p_ids, '{}')))
     returning tipo, chave)
  select count(*), array_agg(substr(chave, 8)::bigint) filter (where tipo = 'seguranca' and chave like 'alerta:%')
    into n, al from u;
  if al is not null and meu_papel() = 'dono' then
    update alertas set visto_em = now(), visto_por = auth.uid() where id = any(al) and visto_em is null;
    -- o mesmo alerta some do sino dos outros administradores
    update notificacoes set lida_em = now() where tipo = 'seguranca' and lida_em is null and chave = any(select 'alerta:' || x from unnest(al) x);
  end if;
  return n;
end $$;
revoke all on function public.marcar_notif(bigint[], boolean) from public, anon;
grant execute on function public.marcar_notif(bigint[], boolean) to authenticated;

-- alerta visto pela tela Auditoria também sai do sino
create or replace function public.alerta_visto_sino() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.visto_em is not null and old.visto_em is null then
    update notificacoes set lida_em = coalesce(lida_em, now()) where tipo = 'seguranca' and chave = 'alerta:' || new.id and lida_em is null;
  end if;
  return new;
end $$;
drop trigger if exists alertas_visto_sino on public.alertas;
create trigger alertas_visto_sino after update of visto_em on public.alertas for each row execute function public.alerta_visto_sino();

-- todo alerta de segurança novo vira notificação para cada administrador
create or replace function public.alerta_para_sino() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into notificacoes(usuario, tipo, nivel, titulo, texto, link, chave)
  select p.id, 'seguranca', 2,
         case new.tipo when 'acesso_aparelho' then 'Segurança: aparelho novo' when 'acesso_rede' then 'Segurança: rede nova'
           when 'acesso_madrugada' then 'Segurança: entrada fora do horário' when 'exclusoes' then 'Segurança: muitas exclusões'
           when 'perfil' then 'Segurança: usuário criado, alterado ou removido' when 'banco' then 'Segurança: alteração direto no banco'
           when 'desconto' then 'Desconto acima de 20%' when 'retroativa' then 'OS com data retroativa' when 'pagamento' then 'Pagamento alterado'
           else 'Alerta de segurança' end,
         new.texto, '#auditoria', 'alerta:' || new.id
    from perfis p where p.papel = 'dono'
  on conflict (usuario, chave) do nothing;
  return new;
end $$;
drop trigger if exists alertas_sino on public.alertas;
create trigger alertas_sino after insert on public.alertas for each row execute function public.alerta_para_sino();

-- alertas ainda não vistos entram no sino uma vez
insert into public.notificacoes(usuario, tipo, nivel, titulo, texto, link, chave, push_em)
select p.id, 'seguranca', 2, 'Alerta de segurança', a.texto, '#auditoria', 'alerta:' || a.id, now()
  from public.alertas a cross join public.perfis p where p.papel = 'dono' and a.visto_em is null
on conflict (usuario, chave) do nothing;

-- tempo real: o sino atualiza sozinho
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notificacoes') then
    alter publication supabase_realtime add table public.notificacoes;
  end if;
end $$;

-- ===================== agendamento =====================
-- gatilhos a cada 15 minutos, das 7h às 21h45 de Fortaleza (10h–00h45 UTC); limpeza diária
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname in ('atelie-gatilhos', 'atelie-sino-limpeza');
    perform cron.schedule('atelie-gatilhos', '*/15 0,10-23 * * *', $c$
      select net.http_post(
        url := 'https://soikuujjoiyuvuswbmzl.supabase.co/functions/v1/avisos',
        headers := jsonb_build_object('content-type','application/json','x-token',(select valor from public.app_segredos where chave='token_avisos')),
        body := '{"acao":"gatilhos"}'::jsonb, timeout_milliseconds := 30000)
    $c$);
    perform cron.schedule('atelie-sino-limpeza', '15 6 * * *', $c$
      delete from public.notificacoes where (lida_em is not null and lida_em < now() - interval '60 days') or criado < now() - interval '180 days'
    $c$);
  end if;
end $$;

select (select count(*) from cron.job where jobname in ('atelie-gatilhos','atelie-sino-limpeza')) as agendados,
       (select count(*) from public.notificacoes) as notificacoes;

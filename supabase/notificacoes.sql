-- Ateliê do Tênis · notificações push e avisos diários/semanais
create extension if not exists pg_net;

-- segredos internos (só a função do servidor lê; ninguém pelo app)
create table if not exists public.app_segredos (chave text primary key, valor text not null, criado timestamptz default now());
alter table public.app_segredos enable row level security;
revoke all on public.app_segredos from anon, authenticated;
insert into public.app_segredos(chave, valor) values ('token_avisos', encode(extensions.gen_random_bytes(24), 'hex'))
  on conflict (chave) do nothing;

-- aparelhos com notificação ativada
create table if not exists public.push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique, p256dh text not null, auth text not null,
  aparelho text, criado timestamptz not null default now());
alter table public.push_inscricoes enable row level security;
drop policy if exists push_proprio on public.push_inscricoes;
create policy push_proprio on public.push_inscricoes for all to authenticated
  using (usuario = auth.uid()) with check (usuario = auth.uid());
grant select, insert, update, delete on public.push_inscricoes to authenticated;
revoke all on public.push_inscricoes from anon;

-- avisos gerados (para consulta e e-mail), guardados 90 dias
create table if not exists public.avisos (
  id bigint generated always as identity primary key, criado timestamptz not null default now(),
  tipo text not null, data date not null, titulo text, curto text, conteudo jsonb, html text);
alter table public.avisos enable row level security;
drop policy if exists avisos_dono on public.avisos;
create policy avisos_dono on public.avisos for select to authenticated using (public.meu_papel() = 'dono');
grant select on public.avisos to authenticated;
revoke all on public.avisos from anon;

-- a função do servidor (service_role) precisa ler e gravar estas tabelas
grant all on public.app_segredos, public.push_inscricoes, public.avisos to service_role;
grant usage, select on all sequences in schema public to service_role;
grant select on public.docs, public.perfis to service_role;

-- agendamento: todo dia de segunda a sábado às 07:30 de Fortaleza (10:30 UTC); às segundas inclui o resumo semanal
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'atelie-avisos';
    perform cron.schedule('atelie-avisos', '30 10 * * 1-6', $c$
      select net.http_post(
        url := 'https://soikuujjoiyuvuswbmzl.supabase.co/functions/v1/avisos',
        headers := jsonb_build_object('content-type','application/json','x-token',(select valor from public.app_segredos where chave='token_avisos')),
        body := '{}'::jsonb, timeout_milliseconds := 30000)
    $c$);
  end if;
end $$;

select (select count(*) from cron.job where jobname='atelie-avisos') as agendado,
       (select count(*) from public.app_segredos where chave='token_avisos') as token_criado;

-- Ateliê do Tênis · registro de acessos na auditoria (guardado por 90 dias)
-- Registra no servidor (não depende do navegador): entrada (login), saída (logout) e troca de senha.
-- L = entrou · O = saiu · S = trocou a senha. Guarda IP e aparelho/navegador da sessão.

create or replace function public.audita_login() returns trigger
language plpgsql security definer set search_path = public, auth as $$
declare j jsonb; em text;
begin
  begin
    j := to_jsonb(coalesce(new, old));
    select email into em from auth.users where id = (j->>'user_id')::uuid;
    insert into public.auditoria(usuario, tabela, chave, acao, mudou)
    values ((j->>'user_id')::uuid, 'acesso', 'acesso/' || coalesce(em, j->>'user_id'),
            case when tg_op = 'INSERT' then 'L' else 'O' end,
            jsonb_strip_nulls(jsonb_build_object('ip', j->>'ip', 'aparelho', left(j->>'user_agent', 200))));
  exception when others then null;   -- nunca impede o login por causa do registro
  end;
  return null;
end $$;

drop trigger if exists atelie_audita_login on auth.sessions;
create trigger atelie_audita_login after insert or delete on auth.sessions
  for each row execute function public.audita_login();

create or replace function public.audita_senha() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  begin
    if new.encrypted_password is distinct from old.encrypted_password then
      insert into public.auditoria(usuario, tabela, chave, acao, mudou)
      values (new.id, 'acesso', 'acesso/' || new.email, 'S', null);
    end if;
  exception when others then null;
  end;
  return null;
end $$;

drop trigger if exists atelie_audita_senha on auth.users;
create trigger atelie_audita_senha after update of encrypted_password on auth.users
  for each row execute function public.audita_senha();

revoke execute on function public.audita_login(), public.audita_senha() from anon, authenticated, public;
create index if not exists auditoria_tabela_idx on public.auditoria(tabela, em desc);

-- limpeza diária: acessos com mais de 90 dias (as demais alterações continuam por 24 meses)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'atelie-limpa-acessos';
    perform cron.schedule('atelie-limpa-acessos', '23 3 * * *',
      $c$delete from public.auditoria where tabela = 'acesso' and em < now() - interval '90 days'$c$);
  end if;
end $$;

select (select count(*) from pg_trigger where tgname in ('atelie_audita_login','atelie_audita_senha')) as gatilhos,
       (select count(*) from cron.job where jobname = 'atelie-limpa-acessos') as limpeza_90_dias;

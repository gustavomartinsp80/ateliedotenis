-- Endurecimento de segurança (13/12/2026)
-- 1) Troca obrigatória da senha provisória no primeiro acesso
alter table public.perfis add column if not exists precisa_trocar boolean not null default false;

create or replace function public.senha_trocada() returns void
language sql security definer set search_path = public as $$
  update public.perfis set precisa_trocar = false where id = auth.uid()
$$;

create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare pc public.pre_cadastro;
begin
  perform pg_advisory_xact_lock(424242);
  select * into pc from public.pre_cadastro where lower(email) = lower(new.email);
  insert into public.perfis(id, email, nome, papel, unidade, precisa_trocar)
  values (new.id, new.email,
          coalesce(pc.nome, new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)),
          coalesce(pc.papel, case when not exists (select 1 from public.perfis where papel = 'dono') then 'dono' end),
          pc.unidade,
          pc.email is not null)
  on conflict (id) do nothing;
  return new;
end $$;

-- todos que receberam senha provisória (todos menos o primeiro dono, que criou a própria senha)
update public.perfis set precisa_trocar = true
 where id <> (select id from public.perfis where papel = 'dono' order by criado limit 1);

-- 2) Visitante sem login (anon) não acessa tabelas nem funções
revoke all on public.docs, public.perfis, public.auditoria, public.pre_cadastro from anon;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.meu_papel(), public.minha_unidade(), public.doc_merge(text, jsonb),
  public.proximo_numero(text), public.uso_banco(), public.senha_trocada() to authenticated;

-- 3) Arquivos: só fotos, PDF e XML, até 10 MB cada
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf','application/xml','text/xml']
 where id = 'arquivos';

select (select count(*) from public.perfis where precisa_trocar) as devem_trocar_senha,
       (select count(*) from pg_tables where schemaname='public' and not rowsecurity) as tabelas_sem_rls,
       (select string_agg(p.proname, ',') from pg_proc p join pg_namespace n on n.oid=p.pronamespace
         where n.nspname='public' and has_function_privilege('anon', p.oid, 'execute')) as funcoes_abertas_ao_anon;

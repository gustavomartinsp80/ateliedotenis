-- Ateliê do Tênis · parte 3: auditoria compacta e uso do banco
-- Guarda só o que mudou (diferença campo a campo), não o documento inteiro a cada alteração.

create table if not exists public.auditoria (
  id bigint generated always as identity primary key,
  em timestamptz not null default now(),
  usuario uuid,
  tabela text not null,
  chave text not null,
  acao char(1) not null,          -- I = criou, U = alterou, D = apagou
  mudou jsonb
);
create index if not exists auditoria_chave_idx on public.auditoria(chave, em desc);
create index if not exists auditoria_em_idx on public.auditoria(em desc);

-- diferença entre dois JSON: só as chaves que mudaram; listas que só cresceram guardam apenas os itens novos ("+");
-- listas de objetos do mesmo tamanho (pares da OS) guardam só o campo alterado de cada posição, sem o histórico interno
create or replace function public.jsonb_diff(a jsonb, b jsonb) returns jsonb
language plpgsql immutable as $$
declare r jsonb := '{}'; k text; va jsonb; vb jsonb; i int; la int; lb int; arr jsonb; d jsonb;
begin
  for k in select jsonb_object_keys(coalesce(a,'{}'::jsonb) || coalesce(b,'{}'::jsonb)) loop
    va := a->k; vb := b->k;
    continue when va is not distinct from vb;
    if jsonb_typeof(va) = 'array' and jsonb_typeof(vb) = 'array' then
      la := jsonb_array_length(va); lb := jsonb_array_length(vb);
      if lb > la and la > 0 and jsonb_path_query_array(vb, ('$[0 to ' || (la-1) || ']')::jsonpath) = va then
        r := r || jsonb_build_object(k, jsonb_build_object('+', jsonb_path_query_array(vb, ('$[' || la || ' to last]')::jsonpath)));
      elsif la = lb and lb > 0 and jsonb_typeof(vb->0) = 'object' then
        arr := '{}';
        for i in 0..lb-1 loop
          d := public.jsonb_diff((va->i) - 'hist', (vb->i) - 'hist');
          if d <> '{}'::jsonb then arr := arr || jsonb_build_object(i::text, d); end if;
        end loop;
        if arr <> '{}'::jsonb then r := r || jsonb_build_object(k, arr); end if;
      else
        r := r || jsonb_build_object(k, vb);
      end if;
    elsif jsonb_typeof(va) = 'object' and jsonb_typeof(vb) = 'object' then
      d := public.jsonb_diff(va, vb);
      if d <> '{}'::jsonb then r := r || jsonb_build_object(k, d); end if;
    else
      r := r || jsonb_build_object(k, coalesce(vb, 'null'::jsonb));
    end if;
  end loop;
  return r;
end $$;

create or replace function public.audita_docs() returns trigger
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if coalesce(new.col, old.col) = 'seq' then return null; end if;   -- contador de OS: sem valor para auditoria
  if tg_op = 'INSERT' then
    insert into public.auditoria(usuario, tabela, chave, acao, mudou) values (auth.uid(), 'docs', new.path, 'I', new.data);
  elsif tg_op = 'UPDATE' then
    d := public.jsonb_diff(old.data, new.data);
    if d <> '{}'::jsonb then
      insert into public.auditoria(usuario, tabela, chave, acao, mudou) values (auth.uid(), 'docs', new.path, 'U', d);
    end if;
  else
    insert into public.auditoria(usuario, tabela, chave, acao, mudou) values (auth.uid(), 'docs', old.path, 'D', old.data);
  end if;
  return null;
end $$;
drop trigger if exists docs_auditoria on public.docs;
create trigger docs_auditoria after insert or update or delete on public.docs
  for each row execute function public.audita_docs();

create or replace function public.audita_perfis() returns trigger
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  d := public.jsonb_diff(jsonb_build_object('papel', old.papel, 'unidade', old.unidade), jsonb_build_object('papel', new.papel, 'unidade', new.unidade));
  if d <> '{}'::jsonb then
    insert into public.auditoria(usuario, tabela, chave, acao, mudou) values (auth.uid(), 'perfis', coalesce(new.email, new.id::text), 'U', d);
  end if;
  return null;
end $$;
drop trigger if exists perfis_auditoria on public.perfis;
create trigger perfis_auditoria after update on public.perfis
  for each row execute function public.audita_perfis();

alter table public.auditoria enable row level security;
drop policy if exists auditoria_select on public.auditoria;
create policy auditoria_select on public.auditoria for select to authenticated using (public.meu_papel() = 'dono');
grant select on public.auditoria to authenticated;

-- uso do banco e dos arquivos (para o aviso de espaço)
create or replace function public.uso_banco() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.meu_papel(), '') not in ('dono','contador') then
    raise exception 'sem permissão' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'banco', pg_database_size(current_database()),
    'docs', pg_total_relation_size('public.docs'),
    'auditoria', pg_total_relation_size('public.auditoria'),
    'qtd_docs', (select count(*) from public.docs),
    'qtd_auditoria', (select count(*) from public.auditoria),
    'arquivos', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects where bucket_id = 'arquivos'),
    'qtd_arquivos', (select count(*) from storage.objects where bucket_id = 'arquivos'));
end $$;
grant execute on function public.uso_banco() to authenticated;

-- limpeza automática: apaga registros de auditoria com mais de 24 meses (todo dia 1º, 03h17 UTC), se o pg_cron estiver disponível
do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then null;
  end;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'atelie-limpa-auditoria';
    perform cron.schedule('atelie-limpa-auditoria', '17 3 1 * *', $c$delete from public.auditoria where em < now() - interval '24 months'$c$);
  end if;
end $$;

select 'ok' as auditoria, exists (select 1 from pg_extension where extname = 'pg_cron') as limpeza_automatica;

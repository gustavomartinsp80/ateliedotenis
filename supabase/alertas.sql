-- Ateliê do Tênis · alertas de segurança (17/12/2026)
-- Criados sozinhos pelo banco quando algo foge do normal. Só o administrador vê e marca como visto.
-- Nenhum usuário grava alerta: só os gatilhos abaixo (security definer).

create table if not exists public.alertas (
  id bigint generated always as identity primary key,
  em timestamptz not null default now(),
  tipo text not null,
  texto text not null,
  usuario uuid,
  chave text,
  visto_em timestamptz,
  visto_por uuid
);
create index if not exists alertas_em_idx on public.alertas(em desc);
create index if not exists alertas_nao_vistos_idx on public.alertas(em desc) where visto_em is null;
alter table public.alertas enable row level security;
drop policy if exists alertas_select on public.alertas;
create policy alertas_select on public.alertas for select to authenticated using (public.meu_papel() = 'dono');
grant select on public.alertas to authenticated;

create or replace function public.marcar_alertas_vistos(p_ids bigint[] default null) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if public.meu_papel() is distinct from 'dono' then raise exception 'sem permissão' using errcode = '42501'; end if;
  update public.alertas set visto_em = now(), visto_por = auth.uid()
   where visto_em is null and (p_ids is null or id = any(p_ids));
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.marcar_alertas_vistos(bigint[]) from anon, public;
grant execute on function public.marcar_alertas_vistos(bigint[]) to authenticated;

-- usuário criado, alterado ou removido entra na auditoria (antes só a alteração entrava)
create or replace function public.audita_perfis() returns trigger
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if tg_op = 'INSERT' then
    insert into public.auditoria(usuario, tabela, chave, acao, mudou)
    values (auth.uid(), 'perfis', coalesce(new.email, new.id::text), 'I', jsonb_strip_nulls(jsonb_build_object('nome', new.nome, 'papel', new.papel, 'unidade', new.unidade)));
  elsif tg_op = 'DELETE' then
    insert into public.auditoria(usuario, tabela, chave, acao, mudou)
    values (auth.uid(), 'perfis', coalesce(old.email, old.id::text), 'D', jsonb_strip_nulls(jsonb_build_object('nome', old.nome, 'papel', old.papel, 'unidade', old.unidade)));
  else
    d := public.jsonb_diff(jsonb_build_object('papel', old.papel, 'unidade', old.unidade), jsonb_build_object('papel', new.papel, 'unidade', new.unidade));
    if d <> '{}'::jsonb then
      insert into public.auditoria(usuario, tabela, chave, acao, mudou) values (auth.uid(), 'perfis', coalesce(new.email, new.id::text), 'U', d);
    end if;
  end if;
  return null;
end $$;
drop trigger if exists perfis_auditoria on public.perfis;
create trigger perfis_auditoria after insert or update or delete on public.perfis
  for each row execute function public.audita_perfis();

-- rede do endereço de internet: os dois primeiros blocos do IPv4 ou os três primeiros do IPv6
create or replace function public.rede_ip(ip text) returns text language sql immutable as $$
  select case when ip is null then null
              when position(':' in ip) > 0 then array_to_string((string_to_array(ip, ':'))[1:3], ':')
              else array_to_string((string_to_array(ip, '.'))[1:2], '.') end $$;

create or replace function public.quem_alerta(u uuid, chave text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(nullif(p.nome, ''), p.email) from public.perfis p where p.id = u),
                  nullif(split_part(chave, '/', 2), ''), 'direto no banco') $$;

-- alertas a partir da auditoria: acessos, exclusões em massa, perfis e alteração direta no banco
create or replace function public.alerta_auditoria() returns trigger
language plpgsql security definer set search_path = public as $$
declare nome text; n int; h int; ua text; ip text; ja_entrou boolean; ehdt timestamptz := now() - interval '10 minutes';
begin
  begin
    nome := public.quem_alerta(new.usuario, new.chave);
    if new.tabela = 'acesso' and new.acao = 'L' then
      ua := new.mudou->>'aparelho'; ip := new.mudou->>'ip';
      select exists(select 1 from public.auditoria a where a.tabela = 'acesso' and a.acao = 'L' and a.usuario = new.usuario and a.id <> new.id) into ja_entrou;
      if ja_entrou then
        if ua is not null and not exists(select 1 from public.auditoria a where a.tabela = 'acesso' and a.acao = 'L' and a.usuario = new.usuario and a.id <> new.id and a.mudou->>'aparelho' = ua) then
          insert into public.alertas(tipo, texto, usuario, chave) values ('acesso_aparelho', 'Entrada (senha certa) de um aparelho ou navegador nunca usado antes por ' || nome || '.', new.usuario, new.chave);
        elsif ip is not null and not exists(select 1 from public.auditoria a where a.tabela = 'acesso' and a.acao = 'L' and a.usuario = new.usuario and a.id <> new.id and public.rede_ip(a.mudou->>'ip') = public.rede_ip(ip)) then
          insert into public.alertas(tipo, texto, usuario, chave) values ('acesso_rede', 'Entrada (senha certa) de uma rede de internet nunca usada antes por ' || nome || '.', new.usuario, new.chave);
        end if;
      end if;
      h := extract(hour from new.em at time zone 'America/Fortaleza');
      if h >= 22 or h < 6 then
        insert into public.alertas(tipo, texto, usuario, chave) values ('acesso_madrugada', 'Entrada fora do horário (' || to_char(new.em at time zone 'America/Fortaleza', 'HH24:MI') || ') de ' || nome || '.', new.usuario, new.chave);
      end if;
    elsif new.tabela = 'docs' and new.acao = 'D' then
      select count(*) into n from public.auditoria a where a.tabela = 'docs' and a.acao = 'D' and a.usuario is not distinct from new.usuario and a.em > ehdt;
      if n >= 5 and not exists(select 1 from public.alertas l where l.tipo = 'exclusoes' and l.usuario is not distinct from new.usuario and l.em > ehdt) then
        insert into public.alertas(tipo, texto, usuario, chave) values ('exclusoes', 'Muitas exclusões em pouco tempo: ' || nome || ' apagou ' || n || ' registros em 10 minutos.', new.usuario, new.chave);
      end if;
    elsif new.tabela = 'perfis' then
      insert into public.alertas(tipo, texto, usuario, chave) values ('perfil',
        case new.acao when 'I' then 'Usuário novo: ' || new.chave || ' (' || coalesce(new.mudou->>'papel', 'sem função') || '), por ' || nome || '.'
                      when 'D' then 'Usuário removido: ' || new.chave || ', por ' || nome || '.'
                      else 'Perfil de acesso alterado: ' || new.chave || coalesce(' → função ' || (new.mudou->>'papel'), '') || coalesce(' → loja ' || (new.mudou->>'unidade'), '') || ', por ' || nome || '.' end,
        new.usuario, new.chave);
    end if;
    -- alteração feita direto no Supabase (sem usuário do sistema): um alerta a cada 30 minutos
    if new.tabela in ('docs', 'perfis') and new.usuario is null
       and not exists(select 1 from public.alertas l where l.tipo = 'banco' and l.em > now() - interval '30 minutes') then
      insert into public.alertas(tipo, texto, usuario, chave) values ('banco', 'Alteração feita direto no banco, fora do sistema (primeiro registro: ' || new.chave || ').', null, new.chave);
    end if;
  exception when others then null;   -- alerta nunca impede a gravação
  end;
  return null;
end $$;
drop trigger if exists auditoria_alertas on public.auditoria;
create trigger auditoria_alertas after insert on public.auditoria
  for each row execute function public.alerta_auditoria();

-- alertas do negócio, direto na OS: desconto acima de 20%, data retroativa e pagamento já registrado alterado
create or replace function public.alerta_os() returns trigger
language plpgsql security definer set search_path = public as $$
declare nome text; pct numeric; pct_old numeric; i int; n int; num text;
begin
  if new.col <> 'os' then return null; end if;
  begin
    nome := public.quem_alerta(auth.uid(), null);
    num := coalesce(new.data->>'numFmt', new.path);
    pct := case when coalesce((new.data->>'subtotal')::numeric, 0) > 0 then coalesce((new.data->>'desconto')::numeric, 0) / (new.data->>'subtotal')::numeric else 0 end;
    pct_old := case when tg_op = 'UPDATE' and coalesce((old.data->>'subtotal')::numeric, 0) > 0 then coalesce((old.data->>'desconto')::numeric, 0) / (old.data->>'subtotal')::numeric else 0 end;
    if pct > 0.20 and (tg_op = 'INSERT' or pct_old <= 0.20 or (old.data->'desconto') is distinct from (new.data->'desconto')) then
      insert into public.alertas(tipo, texto, usuario, chave) values ('desconto',
        'Desconto de ' || replace(to_char(round(pct * 100, 1), 'FM990.0'), '.', ',') || '% na OS ' || num || coalesce(' (motivo: ' || nullif(new.data->>'motivoDesc', '') || ')', ' (sem motivo)') || ', por ' || nome || '.', auth.uid(), new.path);
    end if;
    if new.data ? 'retroativa' and (tg_op = 'INSERT' or not (old.data ? 'retroativa')) then
      insert into public.alertas(tipo, texto, usuario, chave) values ('retroativa',
        'OS ' || num || ' lançada com data retroativa (' || coalesce(to_char(to_date(new.data->>'entradaYmd', 'YYYY-MM-DD'), 'DD/MM/YYYY'), '?') || ') por ' || nome || coalesce('. Motivo: ' || nullif(new.data->'retroativa'->>'motivo', ''), '') || '.', auth.uid(), new.path);
    end if;
    if tg_op = 'UPDATE' then
      n := coalesce(jsonb_array_length(old.data->'pagamentos'), 0);
      for i in 0..n-1 loop
        if (new.data->'pagamentos'->i) is distinct from (old.data->'pagamentos'->i) then
          insert into public.alertas(tipo, texto, usuario, chave) values ('pagamento', 'Pagamento já registrado foi alterado na OS ' || num || ', por ' || nome || '.', auth.uid(), new.path);
          exit;
        end if;
      end loop;
    end if;
  exception when others then null;
  end;
  return null;
end $$;
drop trigger if exists docs_alertas on public.docs;
create trigger docs_alertas after insert or update on public.docs
  for each row execute function public.alerta_os();

revoke execute on function public.alerta_auditoria(), public.alerta_os() from anon, authenticated, public;

-- limpeza: alertas vistos com mais de 12 meses
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'atelie-limpa-alertas';
    perform cron.schedule('atelie-limpa-alertas', '37 3 * * *',
      $c$delete from public.alertas where visto_em is not null and em < now() - interval '12 months'$c$);
  end if;
end $$;

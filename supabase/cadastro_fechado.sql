-- Ateliê do Tênis · cadastro fechado (19/12/2026)
-- Conta nova só nasce pelo sistema (Configurações › Usuários › Adicionar pessoa), que deixa o pré-cadastro pronto.
-- Qualquer outra criação de conta (tela de login, chamada direta à API, painel do Supabase) é recusada.
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare pc public.pre_cadastro;
begin
  perform pg_advisory_xact_lock(424242);
  select * into pc from public.pre_cadastro where lower(email) = lower(new.email);
  if pc.email is null and exists (select 1 from public.perfis where papel = 'dono') then
    raise exception 'Cadastro fechado: peça ao administrador do Ateliê para criar seu acesso.' using errcode = '42501';
  end if;
  insert into public.perfis(id, email, nome, papel, unidade, precisa_trocar)
  values (new.id, new.email,
          coalesce(pc.nome, new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)),
          coalesce(pc.papel, case when not exists (select 1 from public.perfis where papel = 'dono') then 'dono' end),
          pc.unidade,
          pc.email is not null)
  on conflict (id) do nothing;
  -- o pré-cadastro já foi usado
  if pc.email is not null then delete from public.pre_cadastro where lower(email) = lower(new.email); end if;
  return new;
end $$;
revoke execute on function public.novo_usuario() from public, anon, authenticated;

-- contas que nunca receberam função (cadastros feitos por conta própria antes do fechamento)
select count(*) as sem_funcao from public.perfis where papel is null;

-- o servidor (função avisos) prepara o pré-cadastro e marca a troca obrigatória de senha
grant select, insert, update, delete on public.pre_cadastro to service_role;
grant update (precisa_trocar) on public.perfis to service_role;

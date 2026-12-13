-- Pré-cadastro: o dono deixa nome, função e unidade prontos por e-mail.
-- Quando a conta é criada (no painel do Supabase ou pelo "Criar acesso"), o perfil já nasce com eles.
create table if not exists public.pre_cadastro (
  email text primary key,
  nome text,
  papel text check (papel in ('dono','atendente','central','contador')),
  unidade text,
  criado timestamptz not null default now()
);
alter table public.pre_cadastro enable row level security;
drop policy if exists pre_cadastro_dono on public.pre_cadastro;
create policy pre_cadastro_dono on public.pre_cadastro for all to authenticated
  using (public.meu_papel() = 'dono') with check (public.meu_papel() = 'dono');
grant select, insert, update, delete on public.pre_cadastro to authenticated;

create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare pc public.pre_cadastro;
begin
  perform pg_advisory_xact_lock(424242);
  select * into pc from public.pre_cadastro where lower(email) = lower(new.email);
  insert into public.perfis(id, email, nome, papel, unidade)
  values (new.id, new.email,
          coalesce(pc.nome, new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)),
          coalesce(pc.papel, case when not exists (select 1 from public.perfis where papel = 'dono') then 'dono' end),
          pc.unidade)
  on conflict (id) do nothing;
  return new;
end $$;

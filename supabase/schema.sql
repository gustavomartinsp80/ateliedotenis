-- Ateliê do Tênis · banco do sistema de OS (Supabase / Postgres)
-- Rode este arquivo inteiro uma vez no SQL Editor do projeto Supabase.
-- O primeiro usuário que criar acesso no sistema vira "dono" automaticamente.

-- ===================== PERFIS (quem é quem) =====================
create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nome text,
  papel text check (papel in ('dono','atendente','central','contador')),
  unidade text,
  criado timestamptz not null default now()
);

create or replace function public.meu_papel() returns text
language sql stable security definer set search_path = public as $$
  select papel from public.perfis where id = auth.uid()
$$;

create or replace function public.minha_unidade() returns text
language sql stable security definer set search_path = public as $$
  select unidade from public.perfis where id = auth.uid()
$$;

-- novo usuário do Auth -> cria o perfil (o primeiro vira dono; os demais ficam sem acesso até o dono liberar)
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(424242);
  insert into public.perfis(id, email, nome, papel)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)),
          case when not exists (select 1 from public.perfis where papel = 'dono') then 'dono' end)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.novo_usuario();

alter table public.perfis enable row level security;
drop policy if exists perfis_select on public.perfis;
create policy perfis_select on public.perfis for select to authenticated
  using (id = auth.uid() or public.meu_papel() is not null);
drop policy if exists perfis_update on public.perfis;
create policy perfis_update on public.perfis for update to authenticated
  using (public.meu_papel() = 'dono') with check (public.meu_papel() = 'dono');
drop policy if exists perfis_delete on public.perfis;
create policy perfis_delete on public.perfis for delete to authenticated
  using (public.meu_papel() = 'dono' and id <> auth.uid());

-- ===================== DOCUMENTOS (OS, unidades, serviços, caixa...) =====================
create table if not exists public.docs (
  path text primary key,
  col text not null,
  unidade text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index if not exists docs_col_idx on public.docs(col);
create index if not exists docs_col_unid_idx on public.docs(col, unidade);

-- coleção e unidade são calculadas no banco (o navegador não consegue falsificar)
create or replace function public.docs_antes() returns trigger
language plpgsql as $$
begin
  if new.path !~ '^[A-Za-z0-9_.:@+~-]+/[A-Za-z0-9_.:@+~-]+$' then
    raise exception 'caminho inválido: %', new.path;
  end if;
  new.col := split_part(new.path, '/', 1);
  new.unidade := coalesce(new.data->>'unidade', case when new.col = 'seq' then split_part(new.path, '/', 2) end);
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists docs_antes on public.docs;
create trigger docs_antes before insert or update on public.docs
  for each row execute function public.docs_antes();

alter table public.docs enable row level security;

-- leitura: dono, contador e central veem tudo; atendente vê configurações e só a própria loja
drop policy if exists docs_select on public.docs;
create policy docs_select on public.docs for select to authenticated using (
  public.meu_papel() in ('dono','contador','central')
  or (public.meu_papel() = 'atendente'
      and (col in ('cfg','unidades','servicos','marcas') or unidade = public.minha_unidade()))
);

-- criação: dono tudo; atendente OS, vendas e saídas de caixa da própria loja
drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated with check (
  public.meu_papel() = 'dono'
  or (public.meu_papel() = 'atendente' and col in ('os','vendas','desp') and unidade = public.minha_unidade())
  or (public.meu_papel() in ('atendente','central') and col = 'marcas')
);

-- alteração: dono tudo; atendente só da própria loja; central só OS (etapas)
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated
using (
  public.meu_papel() = 'dono'
  or (public.meu_papel() = 'atendente' and col in ('os','vendas','desp') and unidade = public.minha_unidade())
  or (public.meu_papel() = 'central' and col = 'os')
) with check (
  public.meu_papel() = 'dono'
  or (public.meu_papel() = 'atendente' and col in ('os','vendas','desp') and unidade = public.minha_unidade())
  or (public.meu_papel() = 'central' and col = 'os')
);

drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated using (public.meu_papel() = 'dono');

-- atualização parcial (merge de campos) respeitando as mesmas regras
create or replace function public.doc_merge(p_path text, p_data jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare r jsonb;
begin
  update public.docs set data = data || p_data where path = p_path returning data into r;
  if r is null then raise exception 'documento não encontrado ou sem permissão: %', p_path using errcode = '42501'; end if;
  return r;
end $$;

-- número sequencial da OS por loja, sem duplicar
create or replace function public.proximo_numero(p_unidade text) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not (public.meu_papel() = 'dono' or (public.meu_papel() = 'atendente' and public.minha_unidade() = p_unidade)) then
    raise exception 'sem permissão para abrir OS nesta unidade' using errcode = '42501';
  end if;
  insert into public.docs(path, data) values ('seq/' || p_unidade, '{"proximo":1}'::jsonb) on conflict (path) do nothing;
  update public.docs set data = jsonb_build_object('proximo', coalesce((data->>'proximo')::int, 1) + 1)
    where path = 'seq/' || p_unidade
    returning (data->>'proximo')::int - 1 into n;
  return n;
end $$;

grant execute on function public.doc_merge(text, jsonb) to authenticated;
grant execute on function public.proximo_numero(text) to authenticated;
grant execute on function public.meu_papel() to authenticated;
grant execute on function public.minha_unidade() to authenticated;

grant select, insert, update, delete on public.docs, public.perfis to authenticated;

-- ===================== TEMPO REAL =====================
alter table public.docs replica identity full;
alter table public.perfis replica identity full;
do $$ begin
  begin alter publication supabase_realtime add table public.docs; exception when duplicate_object then null; when undefined_object then null; end;
  begin alter publication supabase_realtime add table public.perfis; exception when duplicate_object then null; when undefined_object then null; end;
end $$;

-- ===================== ARQUIVOS (fotos e notas fiscais) =====================
insert into storage.buckets (id, name, public) values ('arquivos', 'arquivos', false) on conflict (id) do nothing;
drop policy if exists arquivos_ler on storage.objects;
create policy arquivos_ler on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and public.meu_papel() is not null);
drop policy if exists arquivos_enviar on storage.objects;
create policy arquivos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and public.meu_papel() in ('dono','atendente','central'));
drop policy if exists arquivos_apagar on storage.objects;
create policy arquivos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'arquivos' and public.meu_papel() = 'dono');

-- ===================== DADOS INICIAIS (unidades, serviços, taxas) =====================
insert into public.docs(path,data) values
('servicos/s01','{"cat": "Lavagem", "nome": "Lavagem", "sla": 3, "ativo": true, "ordem": 1, "hist": [{"desde": "2026-12-14", "preco": 4500}]}'::jsonb),
('servicos/s02','{"cat": "Lavagem", "nome": "Lavagem (peça de camurça)", "sla": 3, "ativo": true, "ordem": 2, "hist": [{"desde": "2026-12-14", "preco": 5000}]}'::jsonb),
('servicos/s03','{"cat": "Lavagem", "nome": "Lavagem (camurça completa)", "sla": 3, "ativo": true, "ordem": 3, "hist": [{"desde": "2026-12-14", "preco": 5500}]}'::jsonb),
('servicos/s04','{"cat": "Renovação", "nome": "Renovação couro (pequenas manchas e arranhões)", "sla": 2, "ativo": true, "ordem": 4, "hist": [{"desde": "2026-12-14", "preco": 3500}]}'::jsonb),
('servicos/s05','{"cat": "Renovação", "nome": "Renovação camurça (hidratação)", "sla": 2, "ativo": true, "ordem": 5, "hist": [{"desde": "2026-12-14", "preco": 3500}]}'::jsonb),
('servicos/s06','{"cat": "Consertos", "nome": "Colagem simples", "sla": 2, "ativo": true, "ordem": 6, "hist": [{"desde": "2026-12-14", "preco": 2500}]}'::jsonb),
('servicos/s07','{"cat": "Consertos", "nome": "Cola + costura lateral (sola completa)", "sla": 5, "ativo": true, "ordem": 7, "hist": [{"desde": "2026-12-14", "preco": 8500}]}'::jsonb),
('servicos/s08','{"cat": "Consertos", "nome": "Cola + costura por baixo (sola completa)", "sla": 5, "ativo": true, "ordem": 8, "hist": [{"desde": "2026-12-14", "preco": 9500}]}'::jsonb),
('servicos/s09','{"cat": "Consertos", "nome": "Costura no tecido da biqueira (par)", "sla": 3, "ativo": true, "ordem": 9, "hist": [{"desde": "2026-12-14", "preco": 6000}]}'::jsonb),
('servicos/s10','{"cat": "Consertos", "nome": "Troca de forro", "sla": 5, "ativo": true, "ordem": 10, "hist": [{"desde": "2026-12-14", "preco": 7500}]}'::jsonb),
('servicos/s11','{"cat": "Consertos", "nome": "Combo (lavagem + colagem + costura)", "sla": 5, "ativo": true, "ordem": 11, "hist": [{"desde": "2026-12-14", "preco": 11000}]}'::jsonb),
('servicos/s12','{"cat": "Consertos", "nome": "Troca de sola de bico", "sla": 7, "ativo": true, "ordem": 12, "hist": [{"desde": "2026-12-14", "preco": 11500}]}'::jsonb),
('servicos/s13','{"cat": "Consertos", "nome": "Troca de sola de bico desenhada", "sla": 7, "ativo": true, "ordem": 13, "hist": [{"desde": "2026-12-14", "preco": 13000}]}'::jsonb),
('servicos/s14','{"cat": "Pintura", "nome": "Pintura (peça)", "sla": 5, "ativo": true, "ordem": 14, "hist": [{"desde": "2026-12-14", "preco": 4500}]}'::jsonb),
('servicos/s15','{"cat": "Pintura", "nome": "Pintura (entressola)", "sla": 5, "ativo": true, "ordem": 15, "hist": [{"desde": "2026-12-14", "preco": 5500}]}'::jsonb),
('servicos/s16','{"cat": "Pintura", "nome": "Pintura completa", "sla": 7, "ativo": true, "ordem": 16, "hist": [{"desde": "2026-12-14", "preco": 11000}]}'::jsonb),
('servicos/s17','{"cat": "Tingimento de roupa", "nome": "Blusas, camisas, bermudas e shorts", "sla": 7, "ativo": true, "ordem": 17, "hist": []}'::jsonb),
('servicos/s18','{"cat": "Tingimento de roupa", "nome": "Calças, camisas sociais e saias longas", "sla": 7, "ativo": true, "ordem": 18, "hist": []}'::jsonb),
('servicos/s19','{"cat": "Tingimento de roupa", "nome": "Casacos, jaquetas e vestidos", "sla": 7, "ativo": true, "ordem": 19, "hist": []}'::jsonb),
('servicos/s20','{"cat": "Tingimento de roupa", "nome": "Cama, mesa e banho (por peça)", "sla": 7, "ativo": true, "ordem": 20, "hist": []}'::jsonb),
('servicos/s21','{"cat": "Acessórios", "nome": "Par de meia", "sla": 0, "ativo": true, "ordem": 21, "hist": [{"desde": "2026-12-14", "preco": 800}]}'::jsonb),
('servicos/s22','{"cat": "Acessórios", "nome": "3 pares de meia", "sla": 0, "ativo": true, "ordem": 22, "hist": [{"desde": "2026-12-14", "preco": 2000}]}'::jsonb),
('servicos/s23','{"cat": "Acessórios", "nome": "Par de palmilha", "sla": 0, "ativo": true, "ordem": 23, "hist": [{"desde": "2026-12-14", "preco": 2000}]}'::jsonb),
('servicos/s24','{"cat": "Acessórios", "nome": "Par de cadarços", "sla": 0, "ativo": true, "ordem": 24, "hist": [{"desde": "2026-12-14", "preco": 1500}]}'::jsonb),
('unidades/cu','{"nome": "Center Um", "tipo": "box", "local": true, "endereco": "Shopping Center Um, Box 4 · Av. Santos Dumont, 3130 · Aldeota, Fortaleza", "telefone": "85981726009", "prefixo": "CTU-", "sabado": true, "domingo": false, "ativa": true, "feriados": ["2026-12-25", "2027-01-01", "2027-03-19", "2027-03-25", "2027-03-26", "2027-04-21", "2027-05-01", "2027-09-07", "2027-10-12", "2027-11-02", "2027-11-15", "2027-11-20", "2027-12-25"], "ordem": 1, "horario": [{"aberto": false, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}], "cnpj": "", "sigla": "CTU", "cor": "#f7c531", "enviarPadrao": false}'::jsonb),
('unidades/central','{"nome": "Operação central", "tipo": "central", "local": false, "endereco": "", "telefone": "", "prefixo": "", "sabado": true, "domingo": false, "ativa": true, "feriados": ["2026-12-25", "2027-01-01", "2027-03-19", "2027-03-25", "2027-03-26", "2027-04-21", "2027-05-01", "2027-09-07", "2027-10-12", "2027-11-02", "2027-11-15", "2027-11-20", "2027-12-25"], "ordem": 2, "horario": [{"aberto": false, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}], "cnpj": "", "sigla": "CEN", "cor": "#13213f"}'::jsonb),
('unidades/eus','{"nome": "Eusébio", "tipo": "box", "local": true, "endereco": "", "telefone": "", "prefixo": "EUS-", "sabado": true, "domingo": false, "ativa": true, "feriados": ["2026-12-25", "2027-01-01", "2027-03-19", "2027-03-25", "2027-03-26", "2027-04-21", "2027-05-01", "2027-09-07", "2027-10-12", "2027-11-02", "2027-11-15", "2027-11-20", "2027-12-25"], "ordem": 3, "horario": [{"aberto": false, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}, {"aberto": true, "abre": "", "fecha": ""}], "cnpj": "", "sigla": "EUS", "cor": "#1f6fd1", "enviarPadrao": false}'::jsonb),
('seq/cu','{"proximo": 1}'::jsonb),
('seq/eus','{"proximo": 1}'::jsonb),
('cfg/geral','{"instagram": "@ateliedotenisfortaleza", "cnpj": "", "condicoes": "", "taxas": [{"id": "dinheiro", "nome": "Dinheiro", "pct": 0}, {"id": "pix", "nome": "Pix (chave/QR da conta)", "pct": 0}, {"id": "pixmaq", "nome": "Pix na maquininha", "pct": 0.5}, {"id": "deb", "nome": "Débito Visa/Master", "pct": 0.99}, {"id": "debout", "nome": "Débito outras bandeiras", "pct": 1.7}, {"id": "cred1", "nome": "Crédito à vista", "pct": 2.99}, {"id": "cred6", "nome": "Crédito 2x a 6x", "pct": 2.29}, {"id": "cred12", "nome": "Crédito 7x a 12x", "pct": 2.69}]}'::jsonb)
on conflict (path) do nothing;

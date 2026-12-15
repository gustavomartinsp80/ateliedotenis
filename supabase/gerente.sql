-- Perfil Gerente (15/12/2026): vê todas as unidades e opera como a atendente,
-- e também lança despesas, marca quem fez cada serviço (col 'prod') e fecha a semana da equipe (col 'fechsem').
-- Continua sem poder: configurar o sistema, cancelar OS, alterar valores/pagamentos já lançados (os_protege) e apagar documentos.
-- Coleção 'equipe' (cadastro e regras de pagamento): só o administrador grava; gerente lê.

alter table public.perfis drop constraint if exists perfis_papel_check;
alter table public.perfis add constraint perfis_papel_check
  check (papel in ('dono','gerente','atendente','central','contador'));

drop policy if exists docs_select on public.docs;
create policy docs_select on public.docs for select to authenticated using (
  public.meu_papel() in ('dono','gerente','contador','central')
  or (public.meu_papel() = 'atendente'
      and (col in ('cfg','unidades','servicos','marcas') or unidade = public.minha_unidade()))
);

drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated with check (
  public.meu_papel() = 'dono'
  or (public.meu_papel() = 'gerente' and col in ('os','vendas','desp','marcas','prod','fechsem'))
  or (public.meu_papel() = 'atendente' and col in ('os','vendas','desp') and unidade = public.minha_unidade())
  or (public.meu_papel() in ('atendente','central') and col = 'marcas')
);

drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated using (
  public.meu_papel() = 'dono'
  or (public.meu_papel() = 'gerente' and col in ('os','vendas','desp','marcas','prod','fechsem'))
  or (public.meu_papel() = 'atendente' and col in ('os','vendas','desp') and unidade = public.minha_unidade())
  or (public.meu_papel() = 'central' and col = 'os')
) with check (
  public.meu_papel() = 'dono'
  or (public.meu_papel() = 'gerente' and col in ('os','vendas','desp','marcas','prod','fechsem'))
  or (public.meu_papel() = 'atendente' and col in ('os','vendas','desp') and unidade = public.minha_unidade())
  or (public.meu_papel() = 'central' and col = 'os')
);

create or replace function public.proximo_numero(p_unidade text) returns integer
language plpgsql security definer set search_path to 'public' as $function$
declare n integer;
begin
  if not (public.meu_papel() in ('dono','gerente') or (public.meu_papel() = 'atendente' and public.minha_unidade() = p_unidade)) then
    raise exception 'sem permissão para abrir OS nesta unidade' using errcode = '42501';
  end if;
  insert into public.docs(path, data) values ('seq/' || p_unidade, '{"proximo":1}'::jsonb) on conflict (path) do nothing;
  update public.docs set data = jsonb_build_object('proximo', coalesce((data->>'proximo')::int, 1) + 1)
   where path = 'seq/' || p_unidade returning (data->>'proximo')::int - 1 into n;
  return n;
end $function$;

create or replace function public.buscar_cliente(p_tel text) returns jsonb
language plpgsql security definer set search_path to 'public' as $function$
declare t text := regexp_replace(coalesce(p_tel, ''), '\D', '', 'g'); r jsonb;
begin
  if public.meu_papel() not in ('dono','gerente','atendente') then raise exception 'sem permissão' using errcode = '42501'; end if;
  if length(t) < 10 then return null; end if;
  select data into r from public.docs where path = 'clientes/' || t;
  return r;
end $function$;

-- salvar_cliente: mesma função de antes, liberando o gerente
do $$
declare def text;
begin
  select pg_get_functiondef('public.salvar_cliente(text,text,text,text,date,text)'::regprocedure) into def;
  def := replace(def, $q$if not (public.meu_papel() = 'dono' or$q$, $q$if not (public.meu_papel() in ('dono','gerente') or$q$);
  -- telefone estrangeiro (00 + país) pode ter até 15 dígitos
  def := replace(def, $q$length(t) > 13$q$, $q$length(t) > 15$q$);
  execute def;
end $$;

drop policy if exists arquivos_enviar on storage.objects;
create policy arquivos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and public.meu_papel() in ('dono','gerente','atendente','central'));

alter table public.pre_cadastro drop constraint if exists pre_cadastro_papel_check;
alter table public.pre_cadastro add constraint pre_cadastro_papel_check
  check (papel in ('dono','gerente','atendente','central','contador'));

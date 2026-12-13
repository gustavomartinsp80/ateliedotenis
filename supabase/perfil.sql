-- Ateliê do Tênis · tela "Meu perfil": cada usuário troca o próprio nome de exibição e a própria foto
alter table public.perfis add column if not exists foto text;

create or replace function public.alterar_meu_nome(novo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sessão expirada.'; end if;
  novo := btrim(coalesce(novo, ''));
  if length(novo) < 2 or length(novo) > 80 then raise exception 'O nome precisa ter entre 2 e 80 letras.'; end if;
  update public.perfis set nome = novo where id = auth.uid();
end $$;

-- foto pequena (já reduzida no aparelho) guardada como imagem JPEG em texto; vazio remove
create or replace function public.alterar_minha_foto(img text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sessão expirada.'; end if;
  if img is not null and img <> '' then
    if left(img, 23) <> 'data:image/jpeg;base64,' or length(img) > 90000 or img !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' then
      raise exception 'Foto inválida.';
    end if;
  else img := null; end if;
  update public.perfis set foto = img where id = auth.uid();
end $$;

revoke all on function public.alterar_meu_nome(text), public.alterar_minha_foto(text) from public, anon;
grant execute on function public.alterar_meu_nome(text), public.alterar_minha_foto(text) to authenticated;

select count(*) filter (where column_name = 'foto') as coluna_foto from information_schema.columns where table_schema = 'public' and table_name = 'perfis';

-- Ateliê do Tênis · tabela de serviços igual à placa de preços (22/12/2026). Pode rodar de novo.
-- Consertos: prazo de 6 dias úteis. Tingimento: coleta toda terça, entrega 8 dias depois (quarta seguinte).
-- Costura simples logo depois da Colagem simples (R$ 30,00). Combo desativado (as OS antigas continuam com ele).
begin;
-- 1) costura simples
insert into public.docs (path, col, data)
select 'servicos/s-costura-simples', 'servicos',
       '{"cat":"Consertos","nome":"Costura simples","sla":6,"ativo":true,"ordem":0,"hist":[{"desde":"2026-12-22","preco":3000}]}'::jsonb
where not exists (select 1 from public.docs where col = 'servicos' and lower(data->>'nome') = 'costura simples');
-- 2) prazos
update public.docs set data = (data - 'ciclo') || '{"sla":6}'::jsonb where col = 'servicos' and data->>'cat' = 'Consertos';
update public.docs set data = data || '{"sla":7,"ciclo":{"dia":2,"dias":8}}'::jsonb where col = 'servicos' and data->>'cat' ilike 'Tingimento%';
-- 3) combo fora da Nova OS
update public.docs set data = data || '{"ativo":false}'::jsonb where col = 'servicos' and data->>'nome' ilike 'Combo%';
-- 4) ordem da placa (o que não estiver na placa vai para o fim, na ordem de antes)
with placa(pat, o) as (values
  ('lavagem', 1), ('lavagem (peça de camurça)', 2), ('lavagem (camurça completa)', 3),
  ('colagem simples', 10), ('costura simples', 11), ('cola + costura lateral%', 12), ('cola + costura por baixo%', 13),
  ('costura no tecido da biqueira%', 14), ('troca de forro', 15), ('troca de sola de bico', 16), ('troca de sola de bico desenhada', 17),
  ('renovação couro%', 20), ('renovação camurça%', 21),
  ('pintura (peça)', 30), ('pintura (entressola)', 31), ('pintura completa', 32),
  ('%blusas%', 40), ('%calças%', 41), ('%casacos%', 42), ('%cama, mesa%', 43),
  ('par de meia', 50), ('3 pares de meia', 51), ('%palmilha%', 52), ('%cadarço%', 53)),
alvo as (
  select d.path, coalesce((select min(p.o) from placa p where lower(d.data->>'nome') like p.pat), 100 + coalesce((d.data->>'ordem')::int, 0)) as o
  from public.docs d where d.col = 'servicos')
update public.docs d set data = d.data || jsonb_build_object('ordem', a.o) from alvo a where a.path = d.path;
commit;
-- conferência: nome, categoria, ordem, prazo, preço vigente, ativo
do $$ begin raise exception 'ROLLBACK_TESTE %', (select string_agg(format('%s|%s|%s|%s|%s|%s', data->>'ordem', data->>'cat', data->>'nome', coalesce(data->'ciclo'->>'dia','u')||':'||(data->>'sla'),
  (select (h->>'preco') from jsonb_array_elements(data->'hist') h where h->>'desde' <= '2026-12-22' order by h->>'desde' desc limit 1), coalesce(data->>'ativo','true')), E'\n' order by (data->>'ordem')::int) from public.docs where col = 'servicos'); end $$;

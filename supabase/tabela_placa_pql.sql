-- Ateliê do Tênis PARQUELÂNDIA · tabela igual à placa da Parquelândia, com os preços dela (22/12/2026). Pode rodar de novo.
-- Consertos: prazo de 6 dias úteis. Tingimento: coleta toda terça, entrega 8 dias depois (quarta seguinte).
-- Costura simples logo depois da Colagem simples (R$ 30,00). Combo desativado (as OS antigas continuam com ele).
begin;
-- 1) costura simples
insert into public.docs (path, col, data)
select 'servicos/s-costura-simples', 'servicos',
       '{"cat":"Consertos","nome":"Costura simples","sla":6,"ativo":true,"ordem":0,"hist":[{"desde":"2026-12-22","preco":2500}]}'::jsonb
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
-- 5) preços da placa da Parquelândia (novo preço vale de 22/12/2026; OS antigas mantêm o preço da época)
with placa(pat, preco) as (values
  ('lavagem', 3500), ('lavagem (peça de camurça)', 4000), ('lavagem (camurça completa)', 4500),
  ('colagem simples', 2000), ('costura simples', 2500), ('cola + costura lateral%', 6500), ('cola + costura por baixo%', 7500),
  ('costura no tecido da biqueira%', 5000), ('troca de forro', 6000), ('troca de sola de bico', 9500), ('troca de sola de bico desenhada', 11000),
  ('renovação couro%', 2500), ('renovação camurça%', 2500),
  ('pintura (peça)', 3500), ('pintura (entressola)', 4500), ('pintura completa', 8500),
  ('%blusas%', 5500), ('%calças%', 6000), ('%casacos%', 7000), ('%cama, mesa%', 9000),
  ('par de meia', 800), ('3 pares de meia', 2000), ('%palmilha%', 2000), ('%cadarço%', 1500)),
alvo as (
  select d.path, (select p.preco from placa p where lower(d.data->>'nome') like p.pat order by length(p.pat) desc limit 1) as preco,
         (select (h->>'preco')::int from jsonb_array_elements(d.data->'hist') h where h->>'desde' <= '2026-12-22' order by h->>'desde' desc limit 1) as atual
  from public.docs d where d.col = 'servicos')
update public.docs d set data = jsonb_set(d.data, '{hist}',
   coalesce((select jsonb_agg(h) from jsonb_array_elements(d.data->'hist') h where h->>'desde' <> '2026-12-22'), '[]'::jsonb) || jsonb_build_array(jsonb_build_object('desde','2026-12-22','preco',a.preco)))
from alvo a where a.path = d.path and a.preco is not null and a.atual is distinct from a.preco;
commit;
-- conferência: nome, categoria, ordem, prazo, preço vigente, ativo
do $$ begin raise exception 'ROLLBACK_TESTE %', (select string_agg(format('%s|%s|%s|%s|%s|%s', data->>'ordem', data->>'cat', data->>'nome', coalesce(data->'ciclo'->>'dia','u')||':'||(data->>'sla'),
  (select (h->>'preco') from jsonb_array_elements(data->'hist') h where h->>'desde' <= '2026-12-22' order by h->>'desde' desc limit 1), coalesce(data->>'ativo','true')), E'\n' order by (data->>'ordem')::int) from public.docs where col = 'servicos'); end $$;

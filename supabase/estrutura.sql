-- Ateliê do Tênis · ajustes de estrutura do banco (20/12/2026). Pode rodar de novo.
-- 1) índice repetido: docs_col_unid_idx (col, unidade) já atende as buscas só por col
drop index if exists public.docs_col_idx;
-- 2) número de OS nunca se repete
create unique index if not exists docs_os_numero_unico on public.docs ((data->>'numFmt')) where col = 'os';
-- 3) regras mínimas dos registros principais (o banco recusa OS ou despesa malformada, mesmo vinda de fora do app)
alter table public.docs drop constraint if exists docs_os_valida;
alter table public.docs add constraint docs_os_valida check (
  col <> 'os' or (
    data->>'status' in ('aberta','entregue','cancelada')
    and coalesce(data->>'unidade','') <> '' and coalesce(data->>'numFmt','') <> ''
    and jsonb_typeof(data->'itens') = 'array'
    and jsonb_typeof(data->'total') = 'number' and (data->>'total')::numeric >= 0
    and jsonb_typeof(data->'subtotal') = 'number' and (data->>'subtotal')::numeric >= 0
    and (data->'pagamentos' is null or jsonb_typeof(data->'pagamentos') = 'array'))) not valid;
alter table public.docs validate constraint docs_os_valida;
alter table public.docs drop constraint if exists docs_desp_valida;
alter table public.docs add constraint docs_desp_valida check (
  col <> 'desp' or (jsonb_typeof(data->'valor') = 'number' and (data->>'valor')::numeric >= 0
    and coalesce(data->>'status','pago') in ('pago','apagar'))) not valid;
alter table public.docs validate constraint docs_desp_valida;
select 'ok' as estrutura;

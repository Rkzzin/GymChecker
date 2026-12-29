-- REVERSÃO da 20261229120000_camada1_paridade.sql (rodar só se precisar desfazer).
-- Remove apenas o que a migração criou. Nenhum dado das tabelas antigas é tocado,
-- exceto a coluna nova customer.due_day (os dias gravados pelo sistema novo se perdem).
begin;
drop view if exists public.dashboard_monthly;
drop view if exists public.member_overview;
drop function if exists public.renew_subscription(uuid, date, uuid, numeric, text, text, date, integer, date);
drop function if exists public.preview_renewal(uuid, uuid, date, integer);
drop function if exists public.create_member_with_subscription(text, text, text, text, uuid, numeric, text, text, date, integer);
drop function if exists public.v2_active_plan(uuid);
drop function if exists public.v2_check_payment(numeric, text);
drop function if exists public.renewal_dates(date, integer, date, integer, integer);
drop function if exists public.next_due_date(date, integer, integer);
drop function if exists public.plan_months(integer);
drop function if exists public.today_br();
drop index if exists public.payment_subscription_id_idx;
drop index if exists public.payment_payment_date_idx;
drop index if exists public.subscription_customer_end_idx;
alter table public.customer drop column if exists due_day;
commit;

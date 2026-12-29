-- dashboard_monthly: receita, ativas, entradas e saídas por mês.
-- Ativa no mês = tem matrícula que cobre algum dia do mês.
-- Entrada = primeira matrícula da aluna começou no mês.
-- Saída = última matrícula da aluna venceu no mês e ela não voltou (vencida há mais de 5 dias).
begin;

insert into public.customer (id, name) values
  ('d0000000-0000-0000-0000-000000000001', 'Fica'),
  ('d0000000-0000-0000-0000-000000000002', 'Sai'),
  ('d0000000-0000-0000-0000-000000000003', 'Entra');
insert into public.subscription (id, customer_id, plan_id, start_date, end_date) values
  ('e0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', '92925cea-8153-47f6-be6c-328b1c9e1c67', '2026-01-10', '2026-02-10'),
  ('e0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000001', '92925cea-8153-47f6-be6c-328b1c9e1c67', '2026-02-10', '2026-03-10'),
  ('e0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000002', '92925cea-8153-47f6-be6c-328b1c9e1c67', '2026-01-20', '2026-02-20'),
  ('e0000000-0000-0000-0000-000000000004', 'd0000000-0000-0000-0000-000000000003', '92925cea-8153-47f6-be6c-328b1c9e1c67', '2026-02-15', '2026-03-15');
insert into public.payment (customer_id, subscription_id, amount, payment_date, method) values
  ('d0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 80, '2026-01-10', 'pix'),
  ('d0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000002', 100, '2026-02-09', 'pix'),
  ('d0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000003', 80, '2026-01-20', 'dinheiro'),
  ('d0000000-0000-0000-0000-000000000003', 'e0000000-0000-0000-0000-000000000004', 100, '2026-02-15', 'pix');

select test.as_user();
select test.eq((select row(revenue, payments, active_members, new_members, lost_members)::text
                from public.dashboard_monthly where month = '2026-01-01'),
               row(160::numeric, 2::bigint, 2::bigint, 2::bigint, 0::bigint)::text, 'janeiro');
select test.eq((select row(revenue, payments, active_members, new_members, lost_members)::text
                from public.dashboard_monthly where month = '2026-02-01'),
               row(200::numeric, 2::bigint, 3::bigint, 1::bigint, 1::bigint)::text, 'fevereiro: Sai saiu');
select test.eq((select row(revenue, active_members, lost_members)::text
                from public.dashboard_monthly where month = '2026-03-01'),
               row(0::numeric, 2::bigint, 2::bigint)::text, 'março: sem pagamento, duas saídas');
select test.eq((select max(month) from public.dashboard_monthly), date_trunc('month', public.today_br())::date, 'vai até o mês atual');
reset role;

rollback;

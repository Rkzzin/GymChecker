-- member_overview: uma linha por aluna, último vencimento e status (base da página Membros).
-- Limites iguais aos do sistema antigo: vence em até 3 dias = vencendo;
-- venceu há até 5 dias = vencida; mais que isso = inativa.
begin;

insert into public.customer (id, name, phone, status, due_day) values
  ('c0000000-0000-0000-0000-000000000001', 'Em Dia', '1', 'active', null),
  ('c0000000-0000-0000-0000-000000000002', 'Vence Hoje', null, 'active', null),
  ('c0000000-0000-0000-0000-000000000003', 'Venceu Ontem', null, 'active', null),
  ('c0000000-0000-0000-0000-000000000004', 'Sumiu', null, 'active', null),
  ('c0000000-0000-0000-0000-000000000005', 'Sem Matrícula', null, 'active', null),
  ('c0000000-0000-0000-0000-000000000006', 'Arquivada', null, 'archived', 7),
  ('c0000000-0000-0000-0000-000000000007', 'Vence em 3', null, 'active', null),
  ('c0000000-0000-0000-0000-000000000008', 'Venceu há 5', null, 'active', null);

insert into public.subscription (customer_id, plan_id, start_date, end_date) values
  -- histórico antigo + atual: a view tem que pegar a mais recente
  ('c0000000-0000-0000-0000-000000000001', '8ff1432f-06b7-448c-be00-8ee81e5788ec', public.today_br() - 60, public.today_br() - 30),
  ('c0000000-0000-0000-0000-000000000001', '92925cea-8153-47f6-be6c-328b1c9e1c67', public.today_br() - 20, public.today_br() + 10),
  ('c0000000-0000-0000-0000-000000000002', '92925cea-8153-47f6-be6c-328b1c9e1c67', public.today_br() - 30, public.today_br()),
  ('c0000000-0000-0000-0000-000000000003', '92925cea-8153-47f6-be6c-328b1c9e1c67', public.today_br() - 31, public.today_br() - 1),
  ('c0000000-0000-0000-0000-000000000004', '92925cea-8153-47f6-be6c-328b1c9e1c67', public.today_br() - 90, public.today_br() - 60),
  ('c0000000-0000-0000-0000-000000000006', '92925cea-8153-47f6-be6c-328b1c9e1c67', public.today_br() - 90, public.today_br() - 60),
  ('c0000000-0000-0000-0000-000000000007', '92925cea-8153-47f6-be6c-328b1c9e1c67', public.today_br() - 27, public.today_br() + 3),
  ('c0000000-0000-0000-0000-000000000008', '92925cea-8153-47f6-be6c-328b1c9e1c67', public.today_br() - 35, public.today_br() - 5);

select test.as_user();

select test.eq((select count(*) from public.member_overview), 8::bigint, 'uma linha por aluna (inclui arquivadas)');
select test.eq((select row(end_date - public.today_br(), plan_name, days_left)::text from public.member_overview where name = 'Em Dia'),
               row(10, 'Mensal', 10)::text, 'pega a matrícula mais recente');
select test.eq((select string_agg(name || '=' || due_status, ',' order by name collate "C") from public.member_overview where status = 'active'),
               'Em Dia=em_dia,Sem Matrícula=sem_matricula,Sumiu=inativa,Vence Hoje=vencendo,Vence em 3=vencendo,Venceu Ontem=vencida,Venceu há 5=vencida',
               'status por vencimento');
select test.eq((select effective_due_day from public.member_overview where name = 'Em Dia'),
               extract(day from public.today_br() + 10)::int, 'sem dia guardado, usa o dia do último vencimento');
select test.eq((select effective_due_day from public.member_overview where name = 'Arquivada'), 7, 'dia guardado tem prioridade');
select test.eq((select has_phone from public.member_overview where name = 'Em Dia'), true, 'tem telefone');
select test.eq((select has_phone from public.member_overview where name = 'Vence Hoje'), false, 'sem telefone');

-- Ordenação por vencimento como a mãe usa (vermelho em cima).
select test.eq((select string_agg(name, ',' order by end_date nulls last, name) from public.member_overview where status = 'active'),
               'Sumiu,Venceu há 5,Venceu Ontem,Vence Hoje,Vence em 3,Em Dia,Sem Matrícula', 'ordem por vencimento');

reset role;
rollback;

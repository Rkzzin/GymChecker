-- renew_subscription: atômico, regra do vencimento, proteção contra clique duplo (itens críticos).
begin;

-- Aluna com matrícula vencendo 21/12/2026 (criada como no sistema antigo, sem due_day).
insert into public.customer (id, name, phone, status) values
  ('11111111-1111-1111-1111-111111111111', 'Carla', '11988887777', 'active'),
  ('22222222-2222-2222-2222-222222222222', 'Duda', null, 'active');
insert into public.subscription (id, customer_id, plan_id, start_date, end_date) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '92925cea-8153-47f6-be6c-328b1c9e1c67', '2026-11-21', '2026-12-21'),
  ('aaaaaaaa-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', '92925cea-8153-47f6-be6c-328b1c9e1c67', '2026-09-21', '2026-10-21');
insert into public.payment (customer_id, subscription_id, amount, payment_date, method) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', 100, '2026-11-20', 'pix');

select test.as_user();

-- Prévia mostra o que vai acontecer, sem gravar.
select test.eq((select row(start_date, end_date, restarted)::text
                from public.preview_renewal('11111111-1111-1111-1111-111111111111', '92925cea-8153-47f6-be6c-328b1c9e1c67', '2026-12-18', null)),
               row('2026-12-21'::date, '2027-01-21'::date, false)::text, 'prévia da renovação');
select test.eq((select count(*) from public.subscription where customer_id = '11111111-1111-1111-1111-111111111111'), 1::bigint, 'prévia não grava');

-- Renovação normal: 21/12 → 21/01, pagamento em 18/12.
do $$
declare r jsonb;
begin
  r := public.renew_subscription(
    p_customer_id => '11111111-1111-1111-1111-111111111111',
    p_expected_end_date => '2026-12-21',
    p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67',
    p_amount => null, p_method => 'pix', p_payment_notes => null, p_paid_on => '2026-12-18');
  perform test.eq((select row(start_date, end_date)::text from public.subscription where id = (r->>'subscription_id')::uuid),
                  row('2026-12-21'::date, '2027-01-21'::date)::text, 'nova matrícula 21/12 → 21/01');
  perform test.eq((select row(amount, method, payment_date, subscription_id)::text from public.payment where id = (r->>'payment_id')::uuid),
                  row(100::numeric, 'pix', '2026-12-18'::date, (r->>'subscription_id')::uuid)::text, 'pagamento ligado à nova matrícula');
  perform test.eq(r->>'restarted', 'false', 'não recomeçou');
end $$;

-- Clique duplo / outra aba: o vencimento que a tela viu já mudou → recusa.
select test.throws($$select public.renew_subscription(
    p_customer_id => '11111111-1111-1111-1111-111111111111', p_expected_end_date => '2026-12-21',
    p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => null, p_method => 'pix',
    p_payment_notes => null, p_paid_on => '2026-12-18')$$,
  'já foi renovada', 'segunda renovação com dado velho é recusada');
select test.eq((select count(*) from public.subscription where customer_id = '11111111-1111-1111-1111-111111111111'), 2::bigint, 'clique duplo não duplicou');

-- Ficou mais de um ciclo sem pagar: recomeça do pagamento e grava o dia novo.
do $$
declare r jsonb;
begin
  r := public.renew_subscription(
    p_customer_id => '22222222-2222-2222-2222-222222222222', p_expected_end_date => '2026-10-21',
    p_plan_id => '375ffea1-3a68-4f3f-a029-9d01d92b3adf', p_amount => null, p_method => 'dinheiro',
    p_payment_notes => 'voltou', p_paid_on => '2026-12-25');
  perform test.eq((select row(start_date, end_date)::text from public.subscription where id = (r->>'subscription_id')::uuid),
                  row('2026-12-25'::date, '2027-01-25'::date)::text, 'recomeçou 25/12 → 25/01');
  perform test.eq((select due_day from public.customer where id = '22222222-2222-2222-2222-222222222222'), 25::smallint, 'dia passou a ser 25');
  perform test.eq((select amount from public.payment where id = (r->>'payment_id')::uuid), 80::numeric, 'preço do plano Reativação');
  perform test.eq(r->>'restarted', 'true', 'avisa que recomeçou');
end $$;

-- Mudar o dia na renovação: vale já e fica guardado.
do $$
declare r jsonb;
begin
  r := public.renew_subscription(
    p_customer_id => '11111111-1111-1111-1111-111111111111', p_expected_end_date => '2027-01-21',
    p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => 100, p_method => 'pix',
    p_payment_notes => null, p_paid_on => '2027-01-20', p_due_day => 5);
  perform test.eq((select end_date from public.subscription where id = (r->>'subscription_id')::uuid), '2027-02-05'::date, 'dia 5 já na próxima');
  perform test.eq((select due_day from public.customer where id = '11111111-1111-1111-1111-111111111111'), 5::smallint, 'dia 5 guardado');
end $$;

-- Vencimento digitado à mão (paridade com o sistema antigo).
do $$
declare r jsonb;
begin
  r := public.renew_subscription(
    p_customer_id => '11111111-1111-1111-1111-111111111111', p_expected_end_date => '2027-02-05',
    p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => 100, p_method => 'pix',
    p_payment_notes => null, p_paid_on => '2027-02-01', p_end_date => '2027-03-10');
  perform test.eq((select end_date from public.subscription where id = (r->>'subscription_id')::uuid), '2027-03-10'::date, 'vencimento manual respeitado');
end $$;

select test.throws($$select public.renew_subscription(
    p_customer_id => '11111111-1111-1111-1111-111111111111', p_expected_end_date => '2027-03-10',
    p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => 100, p_method => 'pix',
    p_payment_notes => null, p_paid_on => '2027-03-01', p_end_date => '2027-03-10')$$,
  'vencimento', 'vencimento manual precisa ser depois do início');
select test.throws($$select public.renew_subscription(
    p_customer_id => '99999999-9999-9999-9999-999999999999', p_expected_end_date => null,
    p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => 100, p_method => 'pix',
    p_payment_notes => null)$$,
  'aluna', 'aluna inexistente');
select test.throws($$select public.renew_subscription(
    p_customer_id => '11111111-1111-1111-1111-111111111111', p_expected_end_date => '2027-03-10',
    p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => 100, p_method => 'boleto',
    p_payment_notes => null)$$,
  'forma de pagamento', 'método inválido na renovação');

-- Falha no pagamento desfaz a matrícula e o dia novo.
reset role;
create function pg_temp.boom() returns trigger language plpgsql as $$ begin raise exception 'falha simulada no pagamento'; end $$;
create trigger boom before insert on public.payment for each row execute function pg_temp.boom();
select test.as_user();
select test.throws($$select public.renew_subscription(
    p_customer_id => '11111111-1111-1111-1111-111111111111', p_expected_end_date => '2027-03-10',
    p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => 100, p_method => 'pix',
    p_payment_notes => null, p_paid_on => '2027-03-09', p_due_day => 12)$$,
  'falha simulada', 'erro no pagamento propaga');
reset role;
drop trigger boom on public.payment;
select test.eq((select max(end_date) from public.subscription where customer_id = '11111111-1111-1111-1111-111111111111'), '2027-03-10'::date, 'matrícula desfeita');
select test.eq((select due_day from public.customer where id = '11111111-1111-1111-1111-111111111111'), 5::smallint, 'dia não mudou');

rollback;

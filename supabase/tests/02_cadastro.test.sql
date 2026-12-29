-- create_member_with_subscription: tudo ou nada (item crítico).
begin;
select test.as_user();

-- Caminho feliz.
do $$
declare r jsonb;
begin
  r := public.create_member_with_subscription(
    p_name => '  Ana Teste  ', p_phone => '(11) 99999-0000', p_email => null, p_notes => null,
    p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => null,
    p_method => 'pix', p_payment_notes => null, p_paid_on => '2026-12-29');
  perform test.eq((select count(*) from public.customer where id = (r->>'customer_id')::uuid), 1::bigint, 'cria a aluna');
  perform test.eq((select name from public.customer where id = (r->>'customer_id')::uuid), 'Ana Teste', 'nome sem espaços nas pontas');
  perform test.eq((select status from public.customer where id = (r->>'customer_id')::uuid), 'active', 'nasce ativa');
  perform test.eq((select due_day from public.customer where id = (r->>'customer_id')::uuid), 29::smallint, 'guarda o dia de vencimento');
  perform test.eq((select row(start_date, end_date)::text from public.subscription where id = (r->>'subscription_id')::uuid),
                  row('2026-12-29'::date, '2027-01-29'::date)::text, 'matrícula de 1 mês');
  perform test.eq((select row(amount, method, payment_date, customer_id)::text from public.payment where id = (r->>'payment_id')::uuid),
                  row(100::numeric, 'pix', '2026-12-29'::date, (r->>'customer_id')::uuid)::text, 'pagamento com o preço do plano');
  perform test.eq(r->>'end_date', '2027-01-29', 'devolve o vencimento');
end $$;

-- Valor e dia informados.
do $$
declare r jsonb;
begin
  r := public.create_member_with_subscription(
    p_name => 'Bia', p_phone => null, p_email => null, p_notes => null,
    p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => 80,
    p_method => 'dinheiro', p_payment_notes => 'promo', p_paid_on => '2026-12-29', p_due_day => 5);
  perform test.eq((select end_date from public.subscription where id = (r->>'subscription_id')::uuid), '2027-01-05'::date, 'dia 5 escolhido');
  perform test.eq((select amount from public.payment where id = (r->>'payment_id')::uuid), 80::numeric, 'valor informado');
end $$;

-- Falhas não deixam nada gravado.
create temp table antes as select (select count(*) from public.customer) c, (select count(*) from public.subscription) s, (select count(*) from public.payment) p;

select test.throws($$select public.create_member_with_subscription(p_name => 'X', p_phone => null, p_email => null, p_notes => null,
  p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => null, p_method => 'cheque', p_payment_notes => null)$$,
  'forma de pagamento', 'método inválido');
select test.throws($$select public.create_member_with_subscription(p_name => '   ', p_phone => null, p_email => null, p_notes => null,
  p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => null, p_method => 'pix', p_payment_notes => null)$$,
  'nome', 'nome vazio');
select test.throws($$select public.create_member_with_subscription(p_name => 'X', p_phone => null, p_email => null, p_notes => null,
  p_plan_id => 'c5e0161d-59f1-4348-8085-7a7dbd218a53', p_amount => null, p_method => 'pix', p_payment_notes => null)$$,
  'plano', 'plano desativado');
select test.throws($$select public.create_member_with_subscription(p_name => 'X', p_phone => null, p_email => null, p_notes => null,
  p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => -1, p_method => 'pix', p_payment_notes => null)$$,
  'valor', 'valor negativo');

-- Falha no último passo (o pagamento) desfaz aluna e matrícula.
-- Simula com um gatilho que derruba o insert em payment.
reset role;
create function pg_temp.boom() returns trigger language plpgsql as $$ begin raise exception 'falha simulada no pagamento'; end $$;
create trigger boom before insert on public.payment for each row execute function pg_temp.boom();
select test.as_user();
select test.throws($$select public.create_member_with_subscription(p_name => 'Atomica', p_phone => null, p_email => null, p_notes => null,
  p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => null, p_method => 'pix', p_payment_notes => null)$$,
  'falha simulada', 'erro no pagamento propaga');
reset role;
drop trigger boom on public.payment;

select test.eq((select row(c, s, p)::text from antes),
               row((select count(*) from public.customer), (select count(*) from public.subscription), (select count(*) from public.payment))::text,
               'nenhuma falha deixou registro pela metade');
select test.eq((select count(*) from public.customer where name = 'Atomica'), 0::bigint, 'aluna da falha no pagamento não ficou');

rollback;

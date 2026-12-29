-- O sistema antigo continua funcionando no mesmo banco: as mesmas operações
-- que o front da main faz (inserts soltos, sem due_day) seguem válidas.
begin;
select test.as_user();

do $$
declare cid uuid; sid uuid;
begin
  insert into public.customer (name, email, phone, notes, rfid_uid, status)
    values ('Legado', '', '', '', null, 'active') returning id into cid;
  insert into public.subscription (customer_id, plan_id, start_date, end_date)
    values (cid, '92925cea-8153-47f6-be6c-328b1c9e1c67', '2026-12-01', '2026-12-31') returning id into sid;
  insert into public.payment (customer_id, subscription_id, amount, payment_date, method, notes)
    values (cid, sid, 100, '2026-12-01', 'pix', '');
  update public.customer set status = 'archived' where id = cid;
  update public.payment set amount = 90, method = 'dinheiro' where subscription_id = sid;
  update public.subscription set end_date = '2027-01-01' where id = sid;
  perform test.eq((select due_day from public.customer where id = cid), null::smallint, 'due_day fica nulo para o antigo');
  perform test.eq((select end_date from public.member_overview where id = cid), '2027-01-01'::date, 'a lista nova enxerga o que o antigo gravou');
  delete from public.subscription where id = sid;
  perform test.eq((select count(*) from public.payment where customer_id = cid), 0::bigint, 'apagar matrícula ainda apaga o pagamento (cascade)');
end $$;

-- Renovar pela função nova uma aluna cadastrada pelo antigo.
do $$
declare cid uuid; r jsonb;
begin
  insert into public.customer (name, status) values ('Legado 2', 'active') returning id into cid;
  insert into public.subscription (customer_id, plan_id, start_date, end_date)
    values (cid, '92925cea-8153-47f6-be6c-328b1c9e1c67', '2026-12-07', '2027-01-07');
  r := public.renew_subscription(p_customer_id => cid, p_expected_end_date => '2027-01-07',
        p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => null, p_method => 'pix',
        p_payment_notes => null, p_paid_on => '2027-01-06');
  perform test.eq((r->>'end_date'), '2027-02-07', 'função nova renova aluna do antigo');
end $$;

reset role;
rollback;

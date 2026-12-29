-- Regra do vencimento (item crítico).
-- next_due_date(de, dia, meses): mesmo dia `meses` depois; se o mês não tem o dia, usa o último.
-- renewal_dates(venc_anterior, dia, pago_em, meses): vencimento anterior + 1 mês,
--   mantendo o dia, se pagou com até 5 dias de atraso; com mais de 5 dias de atraso
--   recomeça a contar do pagamento e o dia muda.
--   (Decisão do Rick, 29/12/2026, com base no que a mãe faz nos dados de 2026.)
begin;

select test.eq(public.next_due_date('2026-12-21', 21, 1), '2027-01-21'::date, 'dez → jan vira o ano');
select test.eq(public.next_due_date('2026-01-31', 31, 1), '2026-02-28'::date, '31/jan → 28/fev');
select test.eq(public.next_due_date('2028-01-31', 31, 1), '2028-02-29'::date, '31/jan → 29/fev em ano bissexto');
select test.eq(public.next_due_date('2026-02-28', 31, 1), '2026-03-31'::date, 'dia 31 não se perde depois de fevereiro');
select test.eq(public.next_due_date('2026-04-30', 31, 1), '2026-05-31'::date, '30/abr com dia 31 → 31/mai');
select test.eq(public.next_due_date('2026-03-05', 5, 3), '2026-06-05'::date, 'trimestral = 3 meses');
select test.eq(public.next_due_date('2026-12-29', 5, 1), '2027-01-05'::date, 'dia novo vale a partir do próximo mês');

select test.eq(public.plan_months(30), 1, '30 dias = 1 mês');
select test.eq(public.plan_months(90), 3, '90 dias = 3 meses');
select test.eq(public.plan_months(180), 6, '180 dias = 6 meses');
select test.eq(public.plan_months(7), 1, 'plano curto conta como 1 mês');

-- Caso do comprovante de exemplo: pagou 18/12 adiantado, vencia 21/12 → 21/01.
select test.eq((select row(start_date, end_date, due_day, restarted)::text
                from public.renewal_dates('2026-12-21', null, '2026-12-18', 1)),
               row('2026-12-21'::date, '2027-01-21'::date, 21, false)::text,
               'pagamento adiantado: anterior + 1 mês');

-- Até 5 dias de atraso: mantém o dia.
select test.eq((select end_date from public.renewal_dates('2026-12-21', null, '2026-12-25', 1)),
               '2027-01-21'::date, 'atraso de 4 dias não move o dia');
select test.eq((select row(start_date, end_date, restarted)::text
                from public.renewal_dates('2026-12-21', null, '2026-12-26', 1)),
               row('2026-12-21'::date, '2027-01-21'::date, false)::text,
               'atraso de exatamente 5 dias ainda mantém o dia');
select test.eq((select end_date from public.renewal_dates('2026-01-31', 31, '2026-02-03', 1)),
               '2026-02-28'::date, 'dia 31 em fevereiro');
select test.eq((select end_date from public.renewal_dates('2026-02-28', 31, '2026-03-01', 1)),
               '2026-03-31'::date, 'dia 31 guardado na aluna volta em março');
select test.eq((select end_date from public.renewal_dates('2026-02-28', null, '2026-03-01', 1)),
               '2026-03-28'::date, 'sem dia guardado, usa o dia do último vencimento');

-- Mais de 5 dias de atraso: recomeça do pagamento e o dia muda.
select test.eq((select row(start_date, end_date, due_day, restarted)::text
                from public.renewal_dates('2026-12-21', null, '2026-12-27', 1)),
               row('2026-12-27'::date, '2027-01-27'::date, 27, true)::text,
               'atraso de 6 dias: recomeça em 27/12 e vence 27/01');
select test.eq((select row(start_date, end_date, due_day, restarted)::text
                from public.renewal_dates('2026-12-05', null, '2027-01-02', 1)),
               row('2027-01-02'::date, '2027-02-02'::date, 2, true)::text,
               'atraso de 28 dias: recomeça do pagamento');
select test.eq((select row(start_date, end_date, due_day, restarted)::text
                from public.renewal_dates('2026-10-21', null, '2026-12-25', 1)),
               row('2026-12-25'::date, '2027-01-25'::date, 25, true)::text,
               'vencia 21/10, pagou 25/12 → 25/01 e o dia vira 25');
select test.eq((select restarted from public.renewal_dates('2026-01-31', 28, '2026-02-28', 1)),
               true, 'dia guardado não impede o recomeço');
select test.eq((select row(start_date, end_date, restarted)::text
                from public.renewal_dates(null, null, '2026-12-29', 1)),
               row('2026-12-29'::date, '2027-01-29'::date, true)::text,
               'sem matrícula anterior começa do pagamento');
select test.eq((select row(end_date, due_day)::text from public.renewal_dates('2026-12-05', 15, '2027-01-02', 1, 10)),
               row('2027-02-10'::date, 10)::text,
               'recomeço com dia escolhido na tela usa o dia escolhido');

-- Dia editado na renovação vale para o novo vencimento.
select test.eq((select end_date from public.renewal_dates('2026-12-21', 5, '2026-12-20', 1)),
               '2027-01-05'::date, 'mudou o dia para 5');
select test.eq((select end_date from public.renewal_dates('2026-12-05', 5, '2026-12-01', 3)),
               '2027-03-05'::date, 'trimestral renova 3 meses');
-- Trocar para um dia anterior não pode deixar a aluna já vencida no dia em que pagou.
select test.eq((select row(start_date, end_date, restarted)::text
                from public.renewal_dates('2026-12-30', null, '2027-01-02', 1, 1)),
               row('2026-12-30'::date, '2027-02-01'::date, false)::text,
               'vencia 30/12, pagou 02/01 e mudou para dia 1: vence 01/02, não 01/01');

select test.throws($$select public.next_due_date('2026-01-01', 32, 1)$$, 'dia de vencimento', 'dia 32 é inválido');
select test.throws($$select public.next_due_date('2026-01-01', 0, 1)$$, 'dia de vencimento', 'dia 0 é inválido');

rollback;

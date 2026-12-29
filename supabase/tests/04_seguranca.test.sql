-- Segurança das peças novas (item crítico).
begin;

-- Catálogo: nada novo é SECURITY DEFINER, todo mundo tem search_path fixo
-- e nem anon nem PUBLIC podem executar.
select test.eq((select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef), 0::bigint,
               'nenhuma função SECURITY DEFINER em public');
select test.eq((select string_agg(p.proname, ',') from pg_proc p
                where p.pronamespace = 'public'::regnamespace
                  and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
               null, 'todas as funções com search_path fixo');
select test.eq((select string_agg(p.proname, ',') from pg_proc p
                where p.pronamespace = 'public'::regnamespace
                  and (has_function_privilege('anon', p.oid, 'execute'))),
               null, 'anon não executa nenhuma função');
select test.eq((select bool_and(has_function_privilege('authenticated', p.oid, 'execute')) from pg_proc p
                where p.pronamespace = 'public'::regnamespace and p.proname in
                ('create_member_with_subscription', 'renew_subscription', 'preview_renewal', 'next_due_date', 'renewal_dates', 'plan_months', 'today_br')),
               true, 'authenticated executa as funções novas');

-- Views: security_invoker (respeitam a RLS) e fechadas para anon.
select test.eq((select string_agg(c.relname, ',') from pg_class c
                where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'
                  and not coalesce(c.reloptions @> array['security_invoker=true'], false)),
               null, 'todas as views com security_invoker');
select test.eq((select string_agg(c.relname, ',') from pg_class c
                where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'
                  and has_table_privilege('anon', c.oid, 'select')),
               null, 'anon não lê nenhuma view');
select test.eq((select string_agg(c.relname, ',') from pg_class c
                where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'
                  and has_table_privilege('authenticated', c.oid, 'insert')),
               null, 'views são só leitura');
select test.eq((select string_agg(c.relname, ',') from pg_class c
                where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity),
               null, 'RLS ligada em todas as tabelas');

-- Na prática, como anon.
insert into public.customer (name) values ('Secreta');
select test.as_anon();
select test.throws($$select public.create_member_with_subscription(p_name => 'Invasora', p_phone => null, p_email => null, p_notes => null,
  p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => null, p_method => 'pix', p_payment_notes => null)$$,
  'permission denied', 'anon não cadastra');
select test.throws($$select public.renew_subscription(p_customer_id => gen_random_uuid(), p_expected_end_date => null,
  p_plan_id => '92925cea-8153-47f6-be6c-328b1c9e1c67', p_amount => null, p_method => 'pix', p_payment_notes => null)$$,
  'permission denied', 'anon não renova');
select test.throws($$select * from public.member_overview$$, 'permission denied', 'anon não lê a lista de membros');
select test.throws($$select * from public.dashboard_monthly$$, 'permission denied', 'anon não lê o dashboard');
select test.eq((select count(*) from public.customer), 0::bigint, 'anon continua sem ver alunas (RLS antiga intacta)');
reset role;

-- Como usuário logado, a lista aparece.
select test.as_user();
select test.eq((select count(*) from public.member_overview where name = 'Secreta'), 1::bigint, 'logado lê a lista');
reset role;

rollback;

-- Camada 1 (paridade) — GymChecker v2
-- SÓ MUDANÇAS ADITIVAS: o sistema antigo (main) continua rodando neste mesmo banco.
-- Nada aqui renomeia, apaga ou altera colunas/policies existentes.
--
-- Regra do vencimento (decidida com o Rick em 29/12/2026):
--   * novo vencimento = vencimento anterior + 1 mês, no dia de vencimento da aluna;
--     pagar atrasado NÃO move o dia;
--   * se a aluna ficou um ciclo inteiro sem pagar (na data do pagamento já passou
--     1 mês desde o vencimento atual), recomeça a contar do pagamento e o dia muda;
--   * o dia de vencimento é editável por aluna (customer.due_day); vazio = dia do último vencimento.
--
-- Segurança: tudo SECURITY INVOKER (respeita a RLS existente), search_path vazio,
-- EXECUTE/SELECT revogados de PUBLIC/anon (o default ACL do projeto libera para anon).

-- 1. Dia de vencimento por aluna -------------------------------------------------------
alter table public.customer
  add column if not exists due_day smallint
  constraint customer_due_day_range check (due_day between 1 and 31);
comment on column public.customer.due_day is
  'Dia do mês em que a mensalidade vence. Nulo = usar o dia do último vencimento. (v2)';

-- 2. Índices para a lista e o dashboard -------------------------------------------------
create index if not exists subscription_customer_end_idx on public.subscription (customer_id, end_date desc);
create index if not exists payment_payment_date_idx on public.payment (payment_date);
create index if not exists payment_subscription_id_idx on public.payment (subscription_id);

-- 3. Datas ----------------------------------------------------------------------------
-- "Hoje" no fuso da academia (o banco roda em UTC: depois das 21h current_date já é amanhã).
create or replace function public.today_br()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

-- Plano em meses (os planos guardam duration_days: 30, 90, 180).
create or replace function public.plan_months(p_duration_days integer)
returns integer language sql immutable set search_path = '' as $$
  select greatest(1, round(p_duration_days / 30.0))::integer
$$;

-- Mesmo dia, `p_months` meses depois de `p_from`. Se o mês não tiver o dia
-- (31 em abril, 30 em fevereiro), usa o último dia do mês.
create or replace function public.next_due_date(p_from date, p_due_day integer, p_months integer default 1)
returns date language plpgsql immutable set search_path = '' as $$
declare
  v_month date;
  v_last_day integer;
begin
  if p_due_day is null or p_due_day not between 1 and 31 then
    raise exception 'Dia de vencimento inválido: % (use de 1 a 31)', p_due_day;
  end if;
  v_month := (date_trunc('month', p_from) + make_interval(months => p_months))::date;
  v_last_day := extract(day from (v_month + interval '1 month - 1 day'))::integer;
  return make_date(extract(year from v_month)::integer, extract(month from v_month)::integer,
                   least(p_due_day, v_last_day));
end $$;

-- Calcula início/fim da renovação. Função pura (sem tabela) para ser testável.
--   p_prev_end : vencimento atual da aluna (nulo = nunca teve matrícula)
--   p_due_day  : dia guardado na aluna (nulo = dia do p_prev_end)
--   p_new_day  : dia escolhido agora na tela (prevalece sobre tudo)
create or replace function public.renewal_dates(
  p_prev_end date, p_due_day integer, p_paid_on date,
  p_months integer default 1, p_new_day integer default null)
returns table (start_date date, end_date date, due_day integer, restarted boolean)
language plpgsql immutable set search_path = '' as $$
declare
  v_day integer;
  v_end date;
begin
  if p_paid_on is null then
    raise exception 'Data do pagamento é obrigatória';
  end if;

  if p_prev_end is not null then
    v_day := coalesce(p_new_day, p_due_day, extract(day from p_prev_end)::integer);
    -- Ainda dentro do ciclo: um mês depois do vencimento atual ainda não chegou.
    -- (Medido pelo vencimento real, não pelo dia novo, para trocar o dia não
    -- transformar um atraso curto em "ciclo perdido".)
    if (p_prev_end + interval '1 month')::date > p_paid_on then
      v_end := public.next_due_date(p_prev_end, v_day, p_months);
      -- Trocar para um dia anterior pode cair antes do pagamento: empurra um mês.
      if v_end <= p_paid_on then
        v_end := public.next_due_date(p_prev_end, v_day, p_months + 1);
      end if;
      return query select p_prev_end, v_end, v_day, false;
      return;
    end if;
  end if;

  -- Sem matrícula anterior, ou ficou um ciclo inteiro sem pagar: recomeça do pagamento.
  v_day := coalesce(p_new_day, extract(day from p_paid_on)::integer);
  return query select p_paid_on, public.next_due_date(p_paid_on, v_day, p_months), v_day, true;
end $$;

-- 4. Validações compartilhadas ----------------------------------------------------------
create or replace function public.v2_check_payment(p_amount numeric, p_method text)
returns void language plpgsql immutable set search_path = '' as $$
begin
  if p_method is null or p_method not in ('pix', 'dinheiro', 'transferencia') then
    raise exception 'Forma de pagamento inválida: % (use pix, dinheiro ou transferencia)', p_method;
  end if;
  if p_amount is null or p_amount < 0 then
    raise exception 'Valor inválido: %', p_amount;
  end if;
end $$;

create or replace function public.v2_active_plan(p_plan_id uuid)
returns public.plan language plpgsql stable set search_path = '' as $$
declare
  v_plan public.plan;
begin
  select * into v_plan from public.plan where id = p_plan_id;
  if not found or not coalesce(v_plan.is_active, false) then
    raise exception 'Plano inexistente ou desativado';
  end if;
  return v_plan;
end $$;

-- 5. Cadastrar aluna já com matrícula e pagamento (tudo ou nada) ------------------------
create or replace function public.create_member_with_subscription(
  p_name text, p_phone text, p_email text, p_notes text,
  p_plan_id uuid, p_amount numeric, p_method text, p_payment_notes text,
  p_paid_on date default null, p_due_day integer default null)
returns jsonb language plpgsql volatile set search_path = '' as $$
declare
  v_plan public.plan;
  v_paid_on date := coalesce(p_paid_on, public.today_br());
  v_amount numeric;
  v_day integer;
  v_end date;
  v_customer_id uuid;
  v_subscription_id uuid;
  v_payment_id uuid;
begin
  if nullif(trim(p_name), '') is null then
    raise exception 'O nome da aluna é obrigatório';
  end if;
  v_plan := public.v2_active_plan(p_plan_id);
  v_amount := coalesce(p_amount, v_plan.price);
  perform public.v2_check_payment(v_amount, p_method);
  v_day := coalesce(p_due_day, extract(day from v_paid_on)::integer);
  v_end := public.next_due_date(v_paid_on, v_day, public.plan_months(v_plan.duration_days));

  insert into public.customer (name, phone, email, notes, status, due_day, join_date)
  values (trim(p_name), nullif(trim(p_phone), ''), nullif(trim(p_email), ''), nullif(trim(p_notes), ''),
          'active', v_day, v_paid_on)
  returning id into v_customer_id;

  insert into public.subscription (customer_id, plan_id, start_date, end_date)
  values (v_customer_id, v_plan.id, v_paid_on, v_end)
  returning id into v_subscription_id;

  insert into public.payment (customer_id, subscription_id, amount, payment_date, method, notes)
  values (v_customer_id, v_subscription_id, v_amount, v_paid_on, p_method, nullif(trim(p_payment_notes), ''))
  returning id into v_payment_id;

  return jsonb_build_object(
    'customer_id', v_customer_id, 'subscription_id', v_subscription_id, 'payment_id', v_payment_id,
    'start_date', v_paid_on, 'end_date', v_end, 'due_day', v_day, 'amount', v_amount);
end $$;

-- 6. Renovar (= lançar pagamento) -------------------------------------------------------
create or replace function public.preview_renewal(
  p_customer_id uuid, p_plan_id uuid, p_paid_on date default null, p_due_day integer default null)
returns table (start_date date, end_date date, due_day integer, restarted boolean,
               prev_end_date date, amount numeric)
language plpgsql stable set search_path = '' as $$
declare
  v_customer public.customer;
  v_plan public.plan;
  v_prev_end date;
begin
  select * into v_customer from public.customer where id = p_customer_id;
  if not found then
    raise exception 'Aluna não encontrada';
  end if;
  v_plan := public.v2_active_plan(p_plan_id);
  select max(s.end_date) into v_prev_end from public.subscription s where s.customer_id = p_customer_id;

  return query
    select d.start_date, d.end_date, d.due_day, d.restarted, v_prev_end, v_plan.price
    from public.renewal_dates(v_prev_end, v_customer.due_day, coalesce(p_paid_on, public.today_br()),
                              public.plan_months(v_plan.duration_days), p_due_day) d;
end $$;

-- p_expected_end_date: o vencimento que a tela mostrava. Se mudou (clique duplo,
-- outra aba, sistema antigo), recusa em vez de lançar dois meses.
create or replace function public.renew_subscription(
  p_customer_id uuid, p_expected_end_date date, p_plan_id uuid,
  p_amount numeric, p_method text, p_payment_notes text,
  p_paid_on date default null, p_due_day integer default null, p_end_date date default null)
returns jsonb language plpgsql volatile set search_path = '' as $$
declare
  v_customer public.customer;
  v_plan public.plan;
  v_paid_on date := coalesce(p_paid_on, public.today_br());
  v_amount numeric;
  v_prev_end date;
  v_dates record;
  v_end date;
  v_subscription_id uuid;
  v_payment_id uuid;
begin
  -- Trava a aluna: duas renovações simultâneas viram fila, e a segunda cai na checagem abaixo.
  select * into v_customer from public.customer where id = p_customer_id for update;
  if not found then
    raise exception 'Aluna não encontrada';
  end if;

  select max(s.end_date) into v_prev_end from public.subscription s where s.customer_id = p_customer_id;
  if v_prev_end is distinct from p_expected_end_date then
    raise exception 'Esta aluna já foi renovada ou mudou (vencimento atual: %). Recarregue a página.',
      coalesce(to_char(v_prev_end, 'DD/MM/YYYY'), 'nenhum');
  end if;

  v_plan := public.v2_active_plan(p_plan_id);
  v_amount := coalesce(p_amount, v_plan.price);
  perform public.v2_check_payment(v_amount, p_method);

  select * into v_dates
  from public.renewal_dates(v_prev_end, v_customer.due_day, v_paid_on,
                            public.plan_months(v_plan.duration_days), p_due_day);

  v_end := coalesce(p_end_date, v_dates.end_date);
  if v_end <= v_dates.start_date then
    raise exception 'O vencimento (%) precisa ser depois do início (%)',
      to_char(v_end, 'DD/MM/YYYY'), to_char(v_dates.start_date, 'DD/MM/YYYY');
  end if;

  insert into public.subscription (customer_id, plan_id, start_date, end_date)
  values (p_customer_id, v_plan.id, v_dates.start_date, v_end)
  returning id into v_subscription_id;

  insert into public.payment (customer_id, subscription_id, amount, payment_date, method, notes)
  values (p_customer_id, v_subscription_id, v_amount, v_paid_on, p_method, nullif(trim(p_payment_notes), ''))
  returning id into v_payment_id;

  if v_customer.due_day is distinct from v_dates.due_day then
    update public.customer set due_day = v_dates.due_day, updated_at = now() where id = p_customer_id;
  end if;

  return jsonb_build_object(
    'subscription_id', v_subscription_id, 'payment_id', v_payment_id,
    'start_date', v_dates.start_date, 'end_date', v_end, 'due_day', v_dates.due_day,
    'restarted', v_dates.restarted, 'amount', v_amount);
end $$;

-- 7. Lista de Membros (uma linha por aluna, com a matrícula mais recente) ----------------
-- Status com os mesmos limites do sistema antigo.
create or replace view public.member_overview with (security_invoker = true) as
select
  c.id, c.name, c.phone, c.email, c.notes, c.status, c.join_date, c.created_at, c.due_day,
  coalesce(c.due_day::integer, extract(day from ls.end_date)::integer) as effective_due_day,
  (nullif(trim(c.phone), '') is not null) as has_phone,
  ls.id as subscription_id, ls.start_date, ls.end_date, ls.plan_id,
  p.name as plan_name, p.price as plan_price,
  ls.end_date - public.today_br() as days_left,
  case
    when ls.end_date is null then 'sem_matricula'
    when ls.end_date - public.today_br() < -5 then 'inativa'
    when ls.end_date - public.today_br() < 0 then 'vencida'
    when ls.end_date - public.today_br() <= 3 then 'vencendo'
    else 'em_dia'
  end as due_status
from public.customer c
left join lateral (
  select s.id, s.start_date, s.end_date, s.plan_id
  from public.subscription s
  where s.customer_id = c.id
  order by s.end_date desc, s.created_at desc
  limit 1
) ls on true
left join public.plan p on p.id = ls.plan_id;

-- 8. Dashboard por mês -------------------------------------------------------------------
--   ativa no mês  = tem matrícula cobrindo algum dia do mês
--   entrada       = a primeira matrícula da aluna começou no mês
--   saída         = a última matrícula venceu no mês e ela não voltou (vencida há > 5 dias)
create or replace view public.dashboard_monthly with (security_invoker = true) as
with per_customer as (
  select customer_id, min(start_date) as first_start, max(end_date) as last_end
  from public.subscription group by customer_id
), months as (
  select gs::date as month
  from generate_series(
    date_trunc('month', (select min(start_date) from public.subscription)),
    date_trunc('month', public.today_br()),
    interval '1 month') gs
)
select
  m.month,
  coalesce((select sum(p.amount) from public.payment p
            where p.payment_date >= m.month and p.payment_date < (m.month + interval '1 month')), 0) as revenue,
  (select count(*) from public.payment p
   where p.payment_date >= m.month and p.payment_date < (m.month + interval '1 month')) as payments,
  (select count(distinct s.customer_id) from public.subscription s
   where s.start_date < (m.month + interval '1 month') and s.end_date >= m.month) as active_members,
  (select count(*) from per_customer pc
   where pc.first_start >= m.month and pc.first_start < (m.month + interval '1 month')) as new_members,
  (select count(*) from per_customer pc
   where pc.last_end >= m.month and pc.last_end < (m.month + interval '1 month')
     and pc.last_end < public.today_br() - 5) as lost_members
from months m;

-- 9. Permissões ---------------------------------------------------------------------------
revoke all on function public.today_br() from public, anon;
revoke all on function public.plan_months(integer) from public, anon;
revoke all on function public.next_due_date(date, integer, integer) from public, anon;
revoke all on function public.renewal_dates(date, integer, date, integer, integer) from public, anon;
revoke all on function public.v2_check_payment(numeric, text) from public, anon;
revoke all on function public.v2_active_plan(uuid) from public, anon;
revoke all on function public.create_member_with_subscription(text, text, text, text, uuid, numeric, text, text, date, integer) from public, anon;
revoke all on function public.preview_renewal(uuid, uuid, date, integer) from public, anon;
revoke all on function public.renew_subscription(uuid, date, uuid, numeric, text, text, date, integer, date) from public, anon;

grant execute on function public.today_br() to authenticated;
grant execute on function public.plan_months(integer) to authenticated;
grant execute on function public.next_due_date(date, integer, integer) to authenticated;
grant execute on function public.renewal_dates(date, integer, date, integer, integer) to authenticated;
grant execute on function public.v2_check_payment(numeric, text) to authenticated;
grant execute on function public.v2_active_plan(uuid) to authenticated;
grant execute on function public.create_member_with_subscription(text, text, text, text, uuid, numeric, text, text, date, integer) to authenticated;
grant execute on function public.preview_renewal(uuid, uuid, date, integer) to authenticated;
grant execute on function public.renew_subscription(uuid, date, uuid, numeric, text, text, date, integer, date) to authenticated;

revoke all on public.member_overview from public, anon, authenticated;
revoke all on public.dashboard_monthly from public, anon, authenticated;
grant select on public.member_overview to authenticated;
grant select on public.dashboard_monthly to authenticated;

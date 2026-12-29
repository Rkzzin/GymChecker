-- Camada 1 — ajuste da regra de recomeço (decisão do Rick, 29/12/2026).
-- Antes: só recomeçava se a aluna ficasse um ciclo inteiro (1 mês) sem pagar.
-- Agora: recomeça com MAIS DE 5 DIAS de atraso, que é o que a mãe faz na prática
-- (dados de 2026: com 6+ dias de atraso ela deixou o dia mudar em 71% a 98% dos casos).
-- Também é o mesmo limite que a lista usa para "inativa".
--
-- Só troca o corpo de public.renewal_dates (mesma assinatura: as permissões continuam).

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

  -- Pagou adiantado ou com até 5 dias de atraso: mantém o dia (anterior + 1 mês).
  if p_prev_end is not null and p_paid_on - p_prev_end <= 5 then
    v_day := coalesce(p_new_day, p_due_day, extract(day from p_prev_end)::integer);
    v_end := public.next_due_date(p_prev_end, v_day, p_months);
    -- Trocar para um dia anterior pode cair antes do pagamento: empurra um mês.
    if v_end <= p_paid_on then
      v_end := public.next_due_date(p_prev_end, v_day, p_months + 1);
    end if;
    return query select p_prev_end, v_end, v_day, false;
    return;
  end if;

  -- Sem matrícula anterior, ou mais de 5 dias de atraso: recomeça do pagamento.
  v_day := coalesce(p_new_day, extract(day from p_paid_on)::integer);
  return query select p_paid_on, public.next_due_date(p_paid_on, v_day, p_months), v_day, true;
end $$;

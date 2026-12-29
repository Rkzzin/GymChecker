-- Asserções mínimas (sem pgTAP, para não depender de extensão).
create function test.eq(actual anycompatible, expected anycompatible, msg text)
returns void language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FALHOU: % | esperado=% obtido=%', msg, expected, actual;
  end if;
  raise notice 'ok: %', msg;
end $$;

-- Roda o SQL e exige que ele falhe com mensagem contendo `pattern`.
create function test.throws(sql text, pattern text, msg text)
returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when others then
    if sqlerrm ilike '%' || pattern || '%' then
      raise notice 'ok: % (erro: %)', msg, sqlerrm;
      return;
    end if;
    raise exception 'FALHOU: % | erro inesperado: %', msg, sqlerrm;
  end;
  raise exception 'FALHOU: % | não lançou erro', msg;
end $$;

grant execute on all functions in schema test to anon, authenticated;

-- Dados base dos testes (iguais aos planos reais que importam).
insert into public.plan (id, name, price, duration_days, is_active) values
  ('92925cea-8153-47f6-be6c-328b1c9e1c67', 'Mensal', 100, 30, true),
  ('375ffea1-3a68-4f3f-a029-9d01d92b3adf', 'Reativação', 80, 30, true),
  ('8ff1432f-06b7-448c-be00-8ee81e5788ec', 'Trimestral', 270, 90, true),
  ('c5e0161d-59f1-4348-8085-7a7dbd218a53', 'Promoção Ano Novo', 80, 30, false);

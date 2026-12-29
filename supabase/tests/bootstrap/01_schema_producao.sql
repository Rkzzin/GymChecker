-- Réplica do schema de produção (occzvfnlpetsjzaupiua) como medido em 29/12/2026
-- via information_schema/pg_catalog. Serve de base para testar as migrações.
-- Não é migração: o banco real já tem tudo isto.

create table public.plan (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric not null,
  duration_days integer not null,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.customer (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text,
  phone text,
  join_date date default current_date,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  status text default 'active',
  notes text,
  rfid_uid text unique
);

create table public.subscription (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer(id) on delete cascade,
  plan_id uuid not null references public.plan(id),
  start_date date not null,
  end_date date not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.payment (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customer(id),
  subscription_id uuid references public.subscription(id) on delete cascade,
  amount numeric not null,
  payment_date date default current_date,
  method text,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.pending_tags (
  id uuid primary key default gen_random_uuid(),
  rfid_uid text not null,
  created_at timestamptz default now()
);

create table public.access_logs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customer(id) on delete set null,
  customer_name text,
  rfid_uid text not null,
  allowed boolean not null,
  reason text,
  created_at timestamptz default now()
);

alter table public.plan enable row level security;
alter table public.customer enable row level security;
alter table public.subscription enable row level security;
alter table public.payment enable row level security;
alter table public.pending_tags enable row level security;
alter table public.access_logs enable row level security;

create policy "Acesso total para usuários autenticados" on public.customer
  for all to public using (auth.role() = 'authenticated');
create policy "Acesso total para usuários autenticados" on public.payment
  for all to public using (auth.role() = 'authenticated');
create policy "Acesso total para usuários autenticados" on public.plan
  for all to public using (auth.role() = 'authenticated');
create policy "Acesso total para usuários autenticados" on public.subscription
  for all to public using (auth.role() = 'authenticated');
create policy "Service Role full access" on public.pending_tags
  for all to service_role using (true);
create policy "Permitir leitura para usuários autenticados" on public.access_logs
  for select to authenticated using (true);
create policy "Permitir inserção via Service Role" on public.access_logs
  for insert to service_role with check (true);

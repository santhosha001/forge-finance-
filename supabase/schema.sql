-- Forge Finance PostgreSQL schema for Supabase.
-- Run this in the Supabase SQL editor. Row Level Security keeps each user's data private.

create extension if not exists "pgcrypto";

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  scope text not null check (scope in ('business', 'personal')),
  color text not null default '#3b82f6',
  icon text not null default 'Shapes',
  created_at timestamptz not null default now()
);

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('cash', 'bank', 'upi', 'credit_card', 'savings')),
  scope text not null check (scope in ('business', 'personal', 'both')),
  opening_balance numeric(14,2) not null default 0,
  description text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  amount numeric(14,2) not null check (amount > 0),
  type text not null check (type in ('income', 'expense', 'transfer')),
  scope text not null check (scope in ('business', 'personal')),
  category_id uuid references public.categories(id) on delete set null,
  account_id uuid not null references public.accounts(id) on delete cascade,
  to_account_id uuid references public.accounts(id) on delete set null,
  payment_method text not null default 'UPI',
  date date not null default current_date,
  merchant text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  check (type <> 'transfer' or to_account_id is not null),
  check (to_account_id is null or to_account_id <> account_id)
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category_id uuid references public.categories(id) on delete set null,
  scope text not null check (scope in ('business', 'personal')),
  amount numeric(14,2) not null check (amount > 0),
  month char(7) not null,
  alert_threshold integer not null default 80 check (alert_threshold between 1 and 200),
  unique (user_id, name, month)
);

create table if not exists public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  amount numeric(14,2) not null check (amount > 0),
  type text not null check (type in ('income', 'expense')),
  scope text not null check (scope in ('business', 'personal')),
  category_id uuid references public.categories(id) on delete set null,
  account_id uuid not null references public.accounts(id) on delete cascade,
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  start_date date not null,
  next_run_date date not null,
  is_active boolean not null default true,
  notes text not null default ''
);

create index if not exists transactions_user_date_idx on public.transactions (user_id, date desc);
create index if not exists transactions_account_idx on public.transactions (account_id);
create index if not exists categories_user_idx on public.categories (user_id);
create index if not exists budgets_user_month_idx on public.budgets (user_id, month);
create index if not exists recurring_user_idx on public.recurring_transactions (user_id);

alter table public.categories enable row level security;
alter table public.accounts enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring_transactions enable row level security;

do $$
declare t text;
begin
  foreach t in array array['categories','accounts','transactions','budgets','recurring_transactions'] loop
    execute format('drop policy if exists "own data" on public.%I', t);
    execute format('create policy "own data" on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

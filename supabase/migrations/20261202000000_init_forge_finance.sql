-- Forge Finance initial schema.
-- Local-first app with optional Supabase sync. Every table is owned by auth.uid().

create extension if not exists "pgcrypto";

-- Keep updated_at accurate without the client having to send it.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- One row per user. Holds workspace preferences that must survive a reload.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  currency text not null default 'INR',
  business_name text not null default 'Forge Media',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  scope text not null check (scope in ('business', 'personal')),
  color text not null default '#3b82f6',
  icon text not null default 'Shapes',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('cash', 'bank', 'upi', 'credit_card', 'savings')),
  scope text not null check (scope in ('business', 'personal', 'both')),
  opening_balance numeric(14, 2) not null default 0,
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  amount numeric(14, 2) not null check (amount > 0),
  type text not null check (type in ('income', 'expense', 'transfer')),
  scope text not null check (scope in ('business', 'personal')),
  category_id uuid references public.categories(id) on delete set null,
  account_id uuid not null references public.accounts(id) on delete cascade,
  to_account_id uuid references public.accounts(id) on delete cascade,
  payment_method text not null default 'UPI',
  date date not null default current_date,
  merchant text not null default '',
  notes text not null default '',
  source text not null default 'manual' check (source in ('manual', 'recurring', 'import')),
  external_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (type <> 'transfer' or to_account_id is not null),
  check (to_account_id is null or to_account_id <> account_id)
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  category_id uuid references public.categories(id) on delete set null,
  scope text not null check (scope in ('business', 'personal')),
  amount numeric(14, 2) not null check (amount > 0),
  month char(7) not null,
  alert_threshold integer not null default 80 check (alert_threshold between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  amount numeric(14, 2) not null check (amount > 0),
  type text not null check (type in ('income', 'expense')),
  scope text not null check (scope in ('business', 'personal')),
  category_id uuid references public.categories(id) on delete set null,
  account_id uuid not null references public.accounts(id) on delete cascade,
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  start_date date not null,
  next_run_date date not null,
  last_posted_at date,
  is_active boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists categories_user_idx on public.categories (user_id);
create index if not exists accounts_user_idx on public.accounts (user_id);
create index if not exists transactions_user_date_idx on public.transactions (user_id, date desc);
create index if not exists transactions_user_category_idx on public.transactions (user_id, category_id);
create index if not exists transactions_user_account_idx on public.transactions (user_id, account_id);
create unique index if not exists transactions_user_external_idx on public.transactions (user_id, external_id) where external_id is not null;
create index if not exists budgets_user_month_idx on public.budgets (user_id, month);
create index if not exists recurring_user_next_idx on public.recurring_transactions (user_id, next_run_date) where is_active;
create index if not exists receipts_user_transaction_idx on public.receipts (user_id, transaction_id);

drop trigger if exists set_updated_at_profiles on public.profiles;
create trigger set_updated_at_profiles before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists set_updated_at_categories on public.categories;
create trigger set_updated_at_categories before update on public.categories for each row execute function public.set_updated_at();
drop trigger if exists set_updated_at_accounts on public.accounts;
create trigger set_updated_at_accounts before update on public.accounts for each row execute function public.set_updated_at();
drop trigger if exists set_updated_at_transactions on public.transactions;
create trigger set_updated_at_transactions before update on public.transactions for each row execute function public.set_updated_at();
drop trigger if exists set_updated_at_budgets on public.budgets;
create trigger set_updated_at_budgets before update on public.budgets for each row execute function public.set_updated_at();
drop trigger if exists set_updated_at_recurring on public.recurring_transactions;
create trigger set_updated_at_recurring before update on public.recurring_transactions for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.accounts enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring_transactions enable row level security;
alter table public.receipts enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

do $$
declare t text;
begin
  foreach t in array array['categories', 'accounts', 'transactions', 'budgets', 'recurring_transactions', 'receipts'] loop
    execute format('drop policy if exists "own data" on public.%I', t);
    execute format(
      'create policy "own data" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t
    );
  end loop;
end $$;

grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- Private receipt bucket. Files live under <user_id>/<transaction_id>/<file>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  10485760,
  array['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "receipts own files" on storage.objects;
create policy "receipts own files" on storage.objects
  for all to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

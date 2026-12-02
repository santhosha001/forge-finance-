-- Cover every foreign key so deletes and joins do not scan the whole table.
create index if not exists budgets_category_id_idx on public.budgets (category_id);
create index if not exists receipts_transaction_id_idx on public.receipts (transaction_id);
create index if not exists recurring_transactions_account_id_idx on public.recurring_transactions (account_id);
create index if not exists recurring_transactions_category_id_idx on public.recurring_transactions (category_id);
create index if not exists transactions_account_id_idx on public.transactions (account_id);
create index if not exists transactions_category_id_idx on public.transactions (category_id);
create index if not exists transactions_to_account_id_idx on public.transactions (to_account_id);

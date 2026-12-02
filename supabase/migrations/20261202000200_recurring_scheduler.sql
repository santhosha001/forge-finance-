-- Post due recurring rules once a day.
-- Runs as the database owner so it can write across every user's workspace.
create extension if not exists pg_cron;

create or replace function public.post_due_recurring()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  rule record;
  run_date date;
  next_date date;
  guard integer;
  posted integer := 0;
begin
  for rule in
    select id, user_id, name, amount, type, scope, category_id, account_id, frequency, next_run_date, notes
    from public.recurring_transactions
    where is_active and next_run_date <= current_date
    order by next_run_date
  loop
    run_date := rule.next_run_date;
    guard := 0;
    -- Catch up on every missed period, capped so a bad date cannot loop forever.
    while run_date <= current_date and guard < 400 loop
      if not exists (
        select 1 from public.transactions t
        where t.user_id = rule.user_id
          and t.external_id = 'recurring:' || rule.id::text || ':' || run_date::text
      ) then
        insert into public.transactions (
          user_id, name, amount, type, scope, category_id, account_id, to_account_id,
          payment_method, date, merchant, notes, source, external_id
        ) values (
          rule.user_id, rule.name, rule.amount, rule.type, rule.scope, rule.category_id,
          rule.account_id, null, 'Automatic', run_date, '', rule.notes, 'recurring',
          'recurring:' || rule.id::text || ':' || run_date::text
        );
        posted := posted + 1;
      end if;
      next_date := case rule.frequency
        when 'daily' then run_date + 1
        when 'weekly' then run_date + 7
        when 'monthly' then (run_date + interval '1 month')::date
        when 'yearly' then (run_date + interval '1 year')::date
        else run_date + 1
      end;
      run_date := next_date;
      guard := guard + 1;
    end loop;

    update public.recurring_transactions
      set next_run_date = run_date, last_posted_at = current_date
      where id = rule.id;
  end loop;

  return posted;
end;
$$;

revoke all on function public.post_due_recurring() from public;
grant execute on function public.post_due_recurring() to service_role;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'forge-post-recurring') then
    perform cron.unschedule('forge-post-recurring');
  end if;
  perform cron.schedule('forge-post-recurring', '5 0 * * *', 'select public.post_due_recurring();');
end $$;

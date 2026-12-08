-- Enable Realtime for member/admin live sync tables.
-- The app listens via postgres_changes and refetches on each event.

begin;

do $$
declare
  tables text[] := array[
    'plant_species',
    'investment_packages',
    'growth_offers',
    'plant_progress',
    'plant_purchases',
    'profiles',
    'wallet_accounts',
    'wallet_transactions',
    'payment_methods',
    'deposit_requests',
    'withdrawal_requests',
    'withdrawal_schedule_settings',
    'user_payout_methods',
    'referral_commissions',
    'landing_page_drafts'
  ];
  t text;
begin
  foreach t in array tables loop
    if exists (
      select 1
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = t
        and c.relkind = 'r'
    ) and not exists (
      select 1
      from pg_publication_tables pt
      where pt.pubname = 'supabase_realtime'
        and pt.schemaname = 'public'
        and pt.tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

commit;

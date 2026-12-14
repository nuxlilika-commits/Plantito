-- =============================================================================
-- DANGER: irreversible wipe of ALL user accounts and related app data.
-- =============================================================================
-- Run manually in the Supabase SQL Editor (postgres / service role).
-- Do NOT apply this as a numbered migration.
--
-- Removes:
--   - auth.users (sessions, identities, etc. cascade with Auth)
--   - public.profiles and every member/admin row that hangs off them
--   - wallets, plants, deposits/withdrawals, referrals, check-ins, activity
--
-- Does NOT clear Storage (Supabase blocks DELETE on storage.objects from SQL).
-- Empty these buckets in Dashboard → Storage, or via the Storage API:
--   profile-avatars, deposit-receipts
--
-- Keeps:
--   - plant catalog / packages / payment methods / growth offers
--   - admin portal + withdrawal schedule settings (updated_by nulled)
--   - landing page drafts/published content
--   - service_center_faqs
--
-- Optional: keep admin accounts — set keep_admins := true below.
-- =============================================================================

begin;

do $$
declare
  keep_admins boolean := false; -- true = wipe members only; false = wipe everyone
  deleted_auth integer := 0;
begin
  -- Break ON DELETE RESTRICT chains before touching profiles / auth.users.
  delete from public.harvest_claims;
  delete from public.referral_commissions;
  delete from public.daily_checkin_claims;
  delete from public.plant_earnings_progress;
  delete from public.plant_garden_status;
  delete from public.wallet_transactions;
  delete from public.deposit_requests;
  delete from public.withdrawal_requests;
  delete from public.plant_purchases;
  delete from public.auto_grow_plans;

  -- Older DBs may still have this table; 57_drop_referral_reward_milestones drops it.
  if to_regclass('public.referral_reward_claims') is not null then
    execute 'delete from public.referral_reward_claims';
  end if;

  -- Cascading profile children (safe even if already empty).
  delete from public.user_payout_methods;
  delete from public.user_achievements;
  delete from public.member_activity_events;
  delete from public.plant_progress;
  delete from public.wallet_accounts;
  delete from public.admin_user_preferences;
  delete from public.admin_audit_events;

  if keep_admins then
    delete from public.profiles
    where role <> 'admin';

    delete from auth.users as auth_user
    where not exists (
      select 1
      from public.profiles as profile
      where profile.id = auth_user.id
        and profile.role = 'admin'
    );

    get diagnostics deleted_auth = row_count;
  else
    -- Profiles first so RESTRICT tables are already empty, then Auth.
    delete from public.profiles;
    delete from auth.users;
    get diagnostics deleted_auth = row_count;
  end if;

  raise notice 'wipe_all_user_data complete. auth.users deleted=% keep_admins=%',
    deleted_auth, keep_admins;
end;
$$;

-- Sanity check (expect zeros for user tables; catalog/settings may still have rows).
select
  (select count(*) from auth.users) as auth_users,
  (select count(*) from public.profiles) as profiles,
  (select count(*) from public.wallet_accounts) as wallets,
  (select count(*) from public.plant_purchases) as plant_purchases,
  (select count(*) from public.deposit_requests) as deposits,
  (select count(*) from public.withdrawal_requests) as withdrawals,
  (select count(*) from public.referral_commissions) as referral_commissions,
  (select count(*) from public.investment_packages) as packages_kept,
  (select count(*) from storage.objects where bucket_id in ('profile-avatars', 'deposit-receipts')) as user_storage_objects;

commit;

-- Remove unused first-wave referral milestone rewards.
-- Keeps referral_commissions + user_claim_referral_commission intact.
-- Qualifying deposit threshold (>= 500) remains in commission claim logic.

begin;

drop function if exists public.user_claim_referral_reward(integer);

drop policy if exists referral_reward_claims_read_own_or_admin
  on public.referral_reward_claims;

drop table if exists public.referral_reward_claims;

commit;

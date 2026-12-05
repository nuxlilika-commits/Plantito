-- Allow authenticated members to view the current withdrawal schedule.
-- Admin writes remain protected by the existing admin-only policy.

begin;

drop policy if exists withdrawal_schedule_settings_member_read
  on public.withdrawal_schedule_settings;
create policy withdrawal_schedule_settings_member_read
  on public.withdrawal_schedule_settings
  for select to authenticated
  using (true);

grant select on public.withdrawal_schedule_settings to authenticated;

commit;

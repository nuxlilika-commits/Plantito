begin;

create table if not exists public.service_center_faqs (
  id text primary key check (id ~ '^[a-z0-9-]{1,50}$' and id <> 'no-match'),
  question text not null check (char_length(btrim(question)) between 1 and 200),
  answer text not null check (char_length(btrim(answer)) between 1 and 800),
  destination text not null check (
    destination in ('plans', 'deposit', 'wallet', 'withdrawal', 'transactions', 'plant', 'referral')
  )
);

alter table public.service_center_faqs enable row level security;
revoke all on table public.service_center_faqs from anon, authenticated;
grant select on table public.service_center_faqs to anon, authenticated;

drop policy if exists "Read Service Center FAQs" on public.service_center_faqs;
create policy "Read Service Center FAQs"
  on public.service_center_faqs for select to anon, authenticated
  using (true);

insert into public.service_center_faqs (id, question, answer, destination)
values (
  'payment-reference',
  'Where do I enter my payment reference for a plan?',
  'On the Payment screen, select your external payment method. Enter the transfer or receipt reference in the reference number field, then tap Submit proof.',
  'plans'
)
on conflict (id) do nothing;

commit;

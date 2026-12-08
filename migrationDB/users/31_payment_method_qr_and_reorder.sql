-- Payment method QR uploads + admin reorder.

begin;

alter table public.payment_methods
  add column if not exists qr_image_url text;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'payment-qr-images',
  'payment-qr-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists payment_qr_images_public_read on storage.objects;
create policy payment_qr_images_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'payment-qr-images');

drop policy if exists payment_qr_images_admin_insert on storage.objects;
create policy payment_qr_images_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-qr-images'
    and (select public.is_admin())
  );

drop policy if exists payment_qr_images_admin_update on storage.objects;
create policy payment_qr_images_admin_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'payment-qr-images'
    and (select public.is_admin())
  )
  with check (
    bucket_id = 'payment-qr-images'
    and (select public.is_admin())
  );

drop policy if exists payment_qr_images_admin_delete on storage.objects;
create policy payment_qr_images_admin_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'payment-qr-images'
    and (select public.is_admin())
  );

create or replace function public.admin_reorder_payment_methods(p_method_ids text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_method_id text;
  idx integer := 0;
  next_order integer;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if p_method_ids is null or coalesce(array_length(p_method_ids, 1), 0) = 0 then
    raise exception 'Payment method order is required' using errcode = '22023';
  end if;

  foreach v_method_id in array p_method_ids
  loop
    idx := idx + 1;
    next_order := idx * 10;

    update public.payment_methods
    set sort_order = next_order
    where id = btrim(v_method_id);

    if not found then
      raise exception 'Payment method was not found' using errcode = 'P0002';
    end if;
  end loop;
end;
$$;

revoke all on function public.admin_reorder_payment_methods(text[]) from public;
grant execute on function public.admin_reorder_payment_methods(text[]) to authenticated;

create or replace function public.admin_delete_payment_method(p_method_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pending_count integer;
  clean_id text := btrim(coalesce(p_method_id, ''));
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if clean_id = '' then
    raise exception 'Payment method id is required' using errcode = '22023';
  end if;

  select count(*)::integer
  into pending_count
  from public.deposit_requests
  where payment_method_id = clean_id
    and status = 'pending';

  if pending_count > 0 then
    raise exception
      'Cannot delete a payment method with % pending deposit(s). Turn it off or finish those deposits first.',
      pending_count
      using errcode = '23503';
  end if;

  delete from public.payment_methods
  where id = clean_id;

  if not found then
    raise exception 'Payment method was not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_delete_payment_method(text) from public;
grant execute on function public.admin_delete_payment_method(text) to authenticated;

commit;

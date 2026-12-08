-- Locale-safe weekday check for withdrawal_schedule_is_open_now().

begin;

create or replace function public.withdrawal_schedule_is_open_now()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  settings public.withdrawal_schedule_settings%rowtype;
  manila_ts timestamp;
  manila_date date;
  manila_weekday text;
begin
  select *
    into settings
  from public.withdrawal_schedule_settings
  where id = 1;

  if not found then
    return true;
  end if;

  if settings.is_open is not true then
    return false;
  end if;

  manila_ts := timezone('Asia/Manila', now());
  manila_date := manila_ts::date;
  manila_weekday := case extract(dow from manila_ts)::integer
    when 0 then 'sunday'
    when 1 then 'monday'
    when 2 then 'tuesday'
    when 3 then 'wednesday'
    when 4 then 'thursday'
    when 5 then 'friday'
    else 'saturday'
  end;

  if settings.schedule_mode = 'everyday' then
    return true;
  end if;

  if settings.schedule_mode = 'specific' then
    return coalesce(manila_weekday = any (settings.available_weekdays), false);
  end if;

  if settings.schedule_mode = 'target' then
    return settings.target_date is not null and settings.target_date = manila_date;
  end if;

  return false;
end;
$$;

revoke all on function public.withdrawal_schedule_is_open_now() from public;
grant execute on function public.withdrawal_schedule_is_open_now() to authenticated;

commit;

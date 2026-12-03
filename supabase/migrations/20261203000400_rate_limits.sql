
create table private.rate_limits (
  actor_id uuid not null references public.profiles on delete cascade,
  operation text not null,
  bucket timestamptz not null,
  attempts integer not null check (attempts > 0),
  primary key(actor_id, operation)
);
alter table private.rate_limits enable row level security;
revoke all on private.rate_limits from public,anon,authenticated;

create function public.consume_operation_limit(unit_id uuid, operation text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  bucket_start timestamptz := date_trunc('minute',clock_timestamp());
  quota integer;
  used integer;
begin
  perform private.assert_admin(unit_id);
  quota := case operation when 'import' then 8 when 'export' then 12 end;
  if quota is null then raise exception 'Operação inválida'; end if;
  insert into private.rate_limits as limits(actor_id,operation,bucket,attempts)
  values(auth.uid(),operation,bucket_start,1)
  on conflict on constraint rate_limits_pkey do update set
    bucket=excluded.bucket,
    attempts=case when limits.bucket=excluded.bucket then least(limits.attempts+1,100) else 1 end
  returning attempts into used;
  return used<=quota;
end
$$;
revoke execute on function public.consume_operation_limit(uuid,text) from public,anon;
grant execute on function public.consume_operation_limit(uuid,text) to authenticated;

create function private.catalog_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name='employees' then
    if new.room_id is not null and (tg_op='INSERT' or old.room_id is distinct from new.room_id) then
      perform 1 from public.rooms r join public.complexes c on c.id=r.complex_id
      where r.id=new.room_id and r.organizational_unit_id=new.organizational_unit_id and r.active and c.active for share;
      if not found then raise exception 'Sala indisponível'; end if;
    end if;
  else
    perform 1 from public.complexes where id=new.complex_id and organizational_unit_id=new.organizational_unit_id and active for share;
    if not found then raise exception 'Complexo indisponível'; end if;
  end if;
  return new;
end
$$;
create trigger catalog_guard before insert or update on public.employees for each row execute function private.catalog_guard();
create trigger catalog_guard before insert on public.rooms for each row execute function private.catalog_guard();

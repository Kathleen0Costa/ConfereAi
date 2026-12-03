
create function public.asset_totals(unit_id uuid) returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('total',count(*),'value',coalesce(sum(acquisition_value),0))
  from public.assets where organizational_unit_id = unit_id and active
$$;

create function public.inventory_totals(session_id uuid) returns jsonb language sql stable security invoker set search_path = '' as $$
  with checks as (
    select * from public.inventory_checks where inventory_session_id = session_id
  ), extras as (
    select * from public.unlisted_assets where inventory_session_id = session_id and status <> 'archived'
  )
  select jsonb_build_object(
    'total',(select count(*) from public.inventory_session_assets where inventory_session_id = session_id),
    'checked',count(*), 'located',count(*) filter(where located), 'missing',count(*) filter(where not located),
    'in_use',count(*) filter(where destination = 'IN_USE'), 'recollection',count(*) filter(where destination = 'RECOLLECTION'),
    'reassessment',count(*) filter(where requires_reassessment), 'unlisted',(select count(*) from extras),
    'unidentified',(select count(*) from extras where not has_identification),
    'conditions',(select coalesce(jsonb_object_agg(conservation_state,n),'{}') from (select conservation_state,count(*) n from checks where conservation_state is not null group by conservation_state) t),
    'complexes',(select coalesce(jsonb_object_agg(name,n),'{}') from (select c.name,count(*) n from checks x join public.complexes c on c.id=x.complex_id where x.located group by c.name) t),
    'rooms',(select coalesce(jsonb_object_agg(name,n),'{}') from (select c.name || ' · ' || r.name as name,count(*) n from checks x join public.rooms r on r.id=x.room_id join public.complexes c on c.id=r.complex_id where x.located group by c.name,r.name) t),
    'days',(select coalesce(jsonb_object_agg(day,n),'{}') from (select (checked_at at time zone 'America/Sao_Paulo')::date as day,count(*) n from checks group by 1) t)
  ) from checks
$$;

create function public.update_asset(asset_key uuid, complex uuid, room uuid, employee uuid,
  condition public.conservation, placement public.destination, label public.identification, notes text, enabled boolean, expected_at timestamptz)
returns void language plpgsql security definer set search_path = '' as $$
declare before_asset public.assets; after_asset public.assets; event text;
begin
  select * into before_asset from public.assets where id = asset_key and private.is_admin(organizational_unit_id) for update;
  if not found then raise exception 'Acesso negado' using errcode = '42501'; end if;
  if before_asset.updated_at is distinct from expected_at then raise exception 'Bem atualizado' using errcode = '40001'; end if;
  update public.assets set complex_id=complex,room_id=room,co_responsible_id=employee,
    current_conservation_state=condition,current_destination=placement,current_identification_type=label,
    current_observations=notes,active=enabled where id=asset_key returning * into after_asset;
  event := case when before_asset.active and not enabled then 'Inativação'
    when (before_asset.complex_id,before_asset.room_id) is distinct from (complex,room) then 'Alteração de localização'
    when before_asset.co_responsible_id is distinct from employee then 'Alteração de corresponsável'
    when before_asset.current_conservation_state is distinct from condition then 'Alteração de estado de conservação'
    when before_asset.current_destination is distinct from placement then 'Alteração de destinação'
    else 'Correção cadastral' end;
  insert into public.asset_history(organizational_unit_id,asset_id,event_type,previous_data,new_data,performed_by)
  values(before_asset.organizational_unit_id,asset_key,event,to_jsonb(before_asset),to_jsonb(after_asset),auth.uid());
end
$$;

revoke execute on function public.asset_totals(uuid),public.inventory_totals(uuid),
  public.update_asset(uuid,uuid,uuid,uuid,public.conservation,public.destination,public.identification,text,boolean,timestamptz) from public,anon;
grant execute on function public.asset_totals(uuid),public.inventory_totals(uuid),
  public.update_asset(uuid,uuid,uuid,uuid,public.conservation,public.destination,public.identification,text,boolean,timestamptz) to authenticated;

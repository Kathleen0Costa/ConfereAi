
create index assets_search_number on public.assets(organizational_unit_id,asset_number) where active;
create index snapshots_asset_year on public.inventory_session_assets(asset_id,inventory_session_id);
create index snapshots_previous_number on public.inventory_session_assets(inventory_session_id,previous_asset_number_snapshot);

create function private.search_term(input text) returns text language sql immutable set search_path = '' as $$
  select '%' || replace(replace(replace(input,chr(92),chr(92)||chr(92)), '%', chr(92)||'%'), '_', chr(92)||'_') || '%'
$$;

create function private.filtered_assets(unit_id uuid, f jsonb, selected uuid[]) returns setof public.assets
language sql stable set search_path = '' as $$
  select a.*
  from public.assets a
  where a.organizational_unit_id=unit_id and (a.active or cardinality(selected)>0)
    and (coalesce(cardinality(selected),0)=0 or a.id=any(selected))
    and (
      nullif(f->>'q','') is null or
      case when f->>'scan'='1' then
        case when exists(select 1 from public.assets exact where exact.organizational_unit_id=unit_id
          and exact.active and exact.asset_number=f->>'q') then a.asset_number=f->>'q' else a.previous_asset_number=f->>'q' end
      else a.asset_number ilike private.search_term(f->>'q') or a.previous_asset_number ilike private.search_term(f->>'q')
        or a.description ilike private.search_term(f->>'q') end
    )
    and (nullif(f->>'number','') is null or a.asset_number ilike private.search_term(f->>'number'))
    and (nullif(f->>'description','') is null or a.description ilike private.search_term(f->>'description'))
    and (nullif(f->>'original','') is null or a.original_conservation_state ilike private.search_term(f->>'original'))
    and (f->>'complex' is null or a.complex_id=(f->>'complex')::uuid)
    and (f->>'room' is null or a.room_id=(f->>'room')::uuid)
    and (f->>'employee' is null or a.co_responsible_id=(f->>'employee')::uuid)
    and (f->>'condition' is null or a.current_conservation_state=(f->>'condition')::public.conservation)
    and (f->>'placement' is null or a.current_destination=(f->>'placement')::public.destination)
    and (f->>'label' is null or a.current_identification_type=(f->>'label')::public.identification)
    and (f->>'noRoom' is distinct from '1' or a.room_id is null)
    and (f->>'noEmployee' is distinct from '1' or a.co_responsible_id is null)
    and (f->>'reassess' is distinct from '1' or a.last_located and a.current_destination='RECOLLECTION')
    and (f->>'min' is null or a.acquisition_value>=(f->>'min')::numeric)
    and (f->>'max' is null or a.acquisition_value<=(f->>'max')::numeric)
    and (f->>'since' is null or a.last_verified_at >= (f->>'since')::date::timestamp at time zone 'America/Sao_Paulo')
    and (f->>'until' is null or a.last_verified_at < ((f->>'until')::date+1)::timestamp at time zone 'America/Sao_Paulo')
    and case f->>'status' when 'located' then a.last_located is true when 'missing' then a.last_located is false
      when 'pending' then a.last_located is null when 'unlisted' then false else true end
    and f->>'unidentified' is distinct from '1'
    and (f->>'year' is null or exists(select 1 from public.inventory_session_assets snap
      join public.inventory_sessions s on s.id=snap.inventory_session_id
      where snap.asset_id=a.id and s.reference_year=(f->>'year')::integer))
$$;

create function public.search_assets(unit_id uuid, f jsonb, selected uuid[], start_row integer, page_size integer, include_totals boolean)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare results jsonb; totals jsonb;
begin
  perform private.assert_admin(unit_id);
  if page_size not between 1 and 500 or start_row<0 or coalesce(cardinality(selected),0)>25 then
    raise exception 'Paginação inválida'; end if;
  select coalesce(jsonb_agg(to_jsonb(items)),'[]') into results from (
    select a.id,a.asset_number,a.previous_asset_number,a.description,a.original_conservation_state,a.acquisition_value,
      a.complex_id,a.room_id,a.co_responsible_id,a.current_conservation_state,a.current_destination,a.current_identification_type,
      a.current_observations,a.last_verified_at,a.last_located,c.name as complex_name,r.name as room_name,e.full_name as employee_name
    from private.filtered_assets(unit_id,f,selected) a
    left join public.complexes c on c.id=a.complex_id
    left join public.rooms r on r.id=a.room_id
    left join public.employees e on e.id=a.co_responsible_id
    order by
      case when f->>'sort'='description' and f->>'order'='desc' then a.description end desc nulls last,
      case when f->>'sort'='description' and f->>'order' is distinct from 'desc' then a.description end asc nulls last,
      case when f->>'sort'='acquisition_value' and f->>'order'='desc' then a.acquisition_value end desc nulls last,
      case when f->>'sort'='acquisition_value' and f->>'order' is distinct from 'desc' then a.acquisition_value end asc nulls last,
      case when f->>'sort'='last_verified_at' and f->>'order'='desc' then a.last_verified_at end desc nulls last,
      case when f->>'sort'='last_verified_at' and f->>'order' is distinct from 'desc' then a.last_verified_at end asc nulls last,
      case when f->>'order'='desc' then a.asset_number end desc nulls last,
      a.asset_number asc, a.id
    offset start_row limit page_size
  ) items;
  if include_totals then
    select jsonb_build_object('count',count(*),'value',coalesce(sum(acquisition_value),0),
      'located',count(*) filter(where last_located),'missing',count(*) filter(where last_located=false),
      'inUse',count(*) filter(where last_located and current_destination='IN_USE'),
      'recollection',count(*) filter(where last_located and current_destination='RECOLLECTION'))
    into totals from private.filtered_assets(unit_id,f,selected);
  end if;
  return jsonb_build_object('rows',results,'totals',totals);
end
$$;

create function public.pending_assets(unit_id uuid, session_id uuid, start_row integer) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with pending as materialized (
    select s.id,s.asset_number_snapshot,s.description_snapshot,s.source_order
    from public.inventory_session_assets s
    where s.organizational_unit_id=unit_id and s.inventory_session_id=session_id
      and not exists (select 1 from public.inventory_checks c where c.inventory_session_asset_id=s.id)
  )
  select jsonb_build_object('count',(select count(*) from pending),'rows',coalesce(
    (select jsonb_agg(to_jsonb(page)) from (select * from pending order by source_order,id offset greatest(0,start_row) limit 30) page),'[]'))
$$;

revoke execute on function public.search_assets(uuid,jsonb,uuid[],integer,integer,boolean),public.pending_assets(uuid,uuid,integer) from public,anon;
grant execute on function public.search_assets(uuid,jsonb,uuid[],integer,integer,boolean),public.pending_assets(uuid,uuid,integer) to authenticated;

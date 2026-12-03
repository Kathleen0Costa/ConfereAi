
create function public.preview_siad(unit_id uuid, records jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform private.assert_admin(unit_id);
  if jsonb_typeof(records) <> 'array' or jsonb_array_length(records)>15000 then raise exception 'Importação inválida'; end if;
  with incoming as (
    select * from jsonb_to_recordset(records) as r(asset_number text,previous_asset_number text,responsible_unit_code text,
      description text,original_conservation_state text,acquisition_value numeric,source_order integer)
  ), comparison as materialized (
    select r.*, a.id is null as is_new,
      case when a.id is null then '[]'::jsonb else to_jsonb(array_remove(array[
        case when a.description is distinct from r.description then 'Descrição' end,
        case when a.previous_asset_number is distinct from r.previous_asset_number then 'Patrimônio anterior' end,
        case when a.responsible_unit_code is distinct from r.responsible_unit_code then 'Unidade responsável' end,
        case when a.original_conservation_state is distinct from r.original_conservation_state then 'Conservação no SIAD' end,
        case when a.acquisition_value is distinct from r.acquisition_value then 'Valor' end,
        case when a.source_order is distinct from r.source_order then 'Ordem na listagem' end
      ],null)) end as changed
    from incoming r left join public.assets a on a.organizational_unit_id=unit_id and a.asset_number=r.asset_number
  )
  select jsonb_build_object(
    'inserted', count(*) filter(where is_new),
    'updated', count(*) filter(where changed<>'[]'),
    'skipped', count(*) filter(where not is_new and changed='[]'),
    'rows', coalesce((select jsonb_agg(to_jsonb(sample)) from (
      select asset_number,description,original_conservation_state,acquisition_value,is_new,changed
      from comparison order by (changed<>'[]') desc,source_order limit 20
    ) sample),'[]')
  ) into result from comparison;
  return result;
end
$$;
revoke execute on function public.preview_siad(uuid,jsonb) from public,anon;
grant execute on function public.preview_siad(uuid,jsonb) to authenticated;

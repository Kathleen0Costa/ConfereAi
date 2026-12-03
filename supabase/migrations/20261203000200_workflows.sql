
create function private.assert_admin(unit_id uuid) returns void language plpgsql stable set search_path = '' as $$
begin
  if not private.is_admin(unit_id) then raise exception 'Acesso negado' using errcode = '42501'; end if;
end
$$;

create function public.create_inventory(unit_id uuid, name text, year integer, notes text, start_time timestamptz, deadline timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  perform private.assert_admin(unit_id);
  insert into public.inventory_sessions(organizational_unit_id,title,reference_year,description,starts_at,deadline_at,created_by)
  values(unit_id,name,year,notes,start_time,deadline,auth.uid()) returning id into result;
  return result;
end
$$;

create function public.transition_inventory(session_id uuid, target public.inventory_status, reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare session public.inventory_sessions;
begin
  select * into session from public.inventory_sessions where id = session_id and private.is_admin(organizational_unit_id) for update;
  if not found then raise exception 'Conferência indisponível'; end if;
  if not (
    (session.status = 'draft' and target = 'active') or
    (session.status = 'active' and target in ('paused','completed')) or
    (session.status = 'paused' and target in ('active','completed')) or
    (session.status = 'completed' and target = 'archived') or
    (session.status in ('completed','archived') and target = 'active' and nullif(btrim(reason),'') is not null)
  ) then raise exception 'Transição inválida ou justificativa ausente'; end if;

  if session.status = 'draft' then
    insert into public.inventory_session_assets(organizational_unit_id,inventory_session_id,asset_id,asset_number_snapshot,
      previous_asset_number_snapshot,responsible_unit_code_snapshot,description_snapshot,
      original_conservation_state_snapshot,acquisition_value_snapshot,source_order)
    select organizational_unit_id,session_id,id,asset_number,previous_asset_number,responsible_unit_code,
      description,original_conservation_state,acquisition_value,source_order
    from public.assets where organizational_unit_id = session.organizational_unit_id and active;
  end if;
  update public.inventory_sessions set status = target,
    completed_at = case when target = 'completed' then now() when target = 'active' then null else session.completed_at end,
    transition_reason = reason where id = session_id;
end
$$;

create function public.save_inventory_check(snapshot_id uuid, expected_version integer, is_located boolean,
  condition public.conservation, placement public.destination, label public.identification, complex uuid,
  room uuid, employee uuid, notes text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  snapshot public.inventory_session_assets;
  session public.inventory_sessions;
  before_asset public.assets;
  after_asset public.assets;
  revision integer;
begin
  select * into snapshot from public.inventory_session_assets where id = snapshot_id and private.is_admin(organizational_unit_id);
  if not found then raise exception 'Bem indisponível'; end if;
  select * into session from public.inventory_sessions where id = snapshot.inventory_session_id for share;
  if session.status <> 'active' then raise exception 'A conferência não está ativa'; end if;

  select * into before_asset from public.assets where id = snapshot.asset_id for update;
  select version into revision from public.inventory_checks where inventory_session_asset_id = snapshot_id;
  if coalesce(revision,0) is distinct from expected_version then
    raise exception 'Este bem foi atualizado. Consulte a versão atual antes de salvar.' using errcode = '40001';
  end if;

  insert into public.inventory_checks(organizational_unit_id,inventory_session_id,inventory_session_asset_id,asset_id,
    located,conservation_state,destination,identification_type,complex_id,room_id,co_responsible_id,observations,checked_by,updated_by)
  values(snapshot.organizational_unit_id,session.id,snapshot_id,snapshot.asset_id,is_located,condition,placement,label,
    complex,room,employee,notes,auth.uid(),auth.uid())
  on conflict(inventory_session_asset_id) do update set
    located = excluded.located, conservation_state = excluded.conservation_state, destination = excluded.destination,
    identification_type = excluded.identification_type, complex_id = excluded.complex_id, room_id = excluded.room_id,
    co_responsible_id = excluded.co_responsible_id, observations = excluded.observations,
    updated_by = auth.uid(), version = public.inventory_checks.version + 1
  returning version into revision;

  update public.assets set last_verified_at = now(), last_located = is_located,
    complex_id = case when is_located then complex else before_asset.complex_id end,
    room_id = case when is_located then room else before_asset.room_id end,
    co_responsible_id = case when is_located then employee else before_asset.co_responsible_id end,
    current_conservation_state = coalesce(condition,before_asset.current_conservation_state),
    current_destination = coalesce(placement,before_asset.current_destination),
    current_identification_type = coalesce(label,before_asset.current_identification_type),
    current_observations = case when is_located then notes else before_asset.current_observations end
  where id = snapshot.asset_id returning * into after_asset;

  insert into public.asset_history(organizational_unit_id,asset_id,event_type,previous_data,new_data,inventory_session_id,performed_by)
  values(snapshot.organizational_unit_id,snapshot.asset_id,'Conferência',to_jsonb(before_asset),to_jsonb(after_asset),session.id,auth.uid());
  return revision;
end
$$;

create function public.import_siad(unit_id uuid, file_name text, digest text, records jsonb, errors jsonb default '[]',
  result_session uuid default null)
returns public.import_batches language plpgsql security definer set search_path = '' as $$
declare
  batch public.import_batches;
  row_data record;
  old_asset public.assets;
  new_asset public.assets;
  snapshot public.inventory_session_assets;
  checks jsonb;
  default_complex uuid;
  revision integer;
begin
  perform private.assert_admin(unit_id);
  if jsonb_typeof(records) <> 'array' or jsonb_array_length(records) not between 1 and 15000
     or digest !~ '^[0-9a-f]{64}$' or length(file_name) > 255
     or jsonb_typeof(errors) <> 'array' or jsonb_array_length(errors) > 15000 then raise exception 'Importação inválida'; end if;
  perform 1 from public.organizational_units where id = unit_id for no key update;
  select * into batch from public.import_batches where organizational_unit_id = unit_id and file_hash = digest;
  if found then return batch; end if;

  if result_session is not null then
    perform 1 from public.inventory_sessions where id = result_session and organizational_unit_id = unit_id
      and status = 'active' for share;
    if not found then raise exception 'Selecione uma conferência ativa da unidade'; end if;
    select id into default_complex from public.complexes where organizational_unit_id = unit_id and active and is_default;
    if not found then raise exception 'Configure o complexo padrão'; end if;
  end if;

  insert into public.import_batches(organizational_unit_id,filename,file_hash,total_rows,invalid_rows,imported_by,error_details)
  values(unit_id,file_name,digest,jsonb_array_length(records)+jsonb_array_length(errors),jsonb_array_length(errors),auth.uid(),errors)
  returning * into batch;

  for row_data in select * from jsonb_to_recordset(records) as r(
    asset_number text, previous_asset_number text, responsible_unit_code text, description text,
    original_conservation_state text, acquisition_value numeric, source_order integer, result jsonb
  ) order by asset_number
  loop
    if nullif(btrim(row_data.responsible_unit_code),'') is null or nullif(btrim(row_data.description),'') is null
      or row_data.asset_number !~ '^[[:alnum:] ./_-]{1,100}$' or row_data.source_order < 1 then
      raise exception 'Linha SIAD inválida';
    end if;

    select * into old_asset from public.assets where organizational_unit_id = unit_id and asset_number = row_data.asset_number for update;
    if found and row(old_asset.previous_asset_number,old_asset.responsible_unit_code,old_asset.description,
      old_asset.original_conservation_state,old_asset.acquisition_value,old_asset.source_order) is not distinct from
      row(row_data.previous_asset_number,row_data.responsible_unit_code,row_data.description,
      row_data.original_conservation_state,row_data.acquisition_value,row_data.source_order)
    then
      batch.skipped_rows := batch.skipped_rows + 1;
      new_asset := old_asset;
    else
      insert into public.assets(organizational_unit_id,asset_number,previous_asset_number,responsible_unit_code,description,
        original_conservation_state,acquisition_value,source_import_id,source_order)
      values(unit_id,row_data.asset_number,row_data.previous_asset_number,row_data.responsible_unit_code,row_data.description,
        row_data.original_conservation_state,row_data.acquisition_value,batch.id,row_data.source_order)
      on conflict(organizational_unit_id,asset_number) do update set
        previous_asset_number = excluded.previous_asset_number, responsible_unit_code = excluded.responsible_unit_code,
        description = excluded.description, original_conservation_state = excluded.original_conservation_state,
        acquisition_value = excluded.acquisition_value, source_import_id = excluded.source_import_id, source_order = excluded.source_order
      returning * into new_asset;
      if old_asset.id is null then batch.inserted_rows := batch.inserted_rows + 1;
      else batch.updated_rows := batch.updated_rows + 1; end if;
      insert into public.asset_history(organizational_unit_id,asset_id,event_type,previous_data,new_data,performed_by)
      values(unit_id,new_asset.id,'Importação',case when old_asset.id is not null then to_jsonb(old_asset) end,to_jsonb(new_asset),auth.uid());
    end if;

    checks := row_data.result;
    if result_session is not null and checks is not null and checks <> 'null'::jsonb then
      select * into snapshot from public.inventory_session_assets where inventory_session_id = result_session and asset_id = new_asset.id;
      if not found then raise exception 'Um resultado do arquivo está fora do snapshot da conferência'; end if;
      select version into revision from public.inventory_checks where inventory_session_asset_id = snapshot.id;
      if revision is not null then raise exception 'Um resultado do arquivo já possui conferência registrada'; end if;
      perform public.save_inventory_check(snapshot.id,0,(checks->>'located')::boolean,
        (checks->>'conservation_state')::public.conservation,(checks->>'destination')::public.destination,
        (checks->>'identification_type')::public.identification,default_complex,null,null,checks->>'observations');
    end if;
  end loop;

  update public.import_batches set inserted_rows = batch.inserted_rows, updated_rows = batch.updated_rows,
    skipped_rows = batch.skipped_rows where id = batch.id returning * into batch;
  return batch;
end
$$;

create function private.session_guard() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  sid uuid;
  current_status public.inventory_status;
begin
  if tg_table_name = 'inventory_checklist_items' then
    select inventory_session_id into sid from public.inventory_checklists where id = new.checklist_id;
    if new.completed then
      if tg_op = 'INSERT' or not old.completed then
        new.completed_at := now();
        new.completed_by := auth.uid();
      end if;
    else
      new.completed_at := null;
      new.completed_by := null;
    end if;
  else sid := new.inventory_session_id;
  end if;
  if sid is null then return new; end if;
  select status into current_status from public.inventory_sessions where id = sid and organizational_unit_id = new.organizational_unit_id for share;
  if not found or current_status in ('completed','archived')
    or (tg_table_name = 'unlisted_assets' and current_status <> 'active')
  then raise exception 'A conferência não aceita esta alteração'; end if;
  return new;
end
$$;

create trigger session_guard before insert or update on public.inventory_checklists for each row execute function private.session_guard();
create trigger session_guard before insert or update on public.inventory_checklist_items for each row execute function private.session_guard();
create trigger session_guard before insert or update on public.inventory_reminders for each row execute function private.session_guard();
create trigger session_guard before insert or update on public.unlisted_assets for each row execute function private.session_guard();

create function private.unlisted_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'reconciled' then
    if not exists (select 1 from public.assets where id = new.reconciled_asset_id
      and organizational_unit_id = new.organizational_unit_id and asset_number = new.asset_number)
    then raise exception 'O número patrimonial oficial não corresponde'; end if;
  elsif new.has_identification and (
    (new.inventory_session_id is null and exists(select 1 from public.assets where organizational_unit_id = new.organizational_unit_id and asset_number = new.asset_number))
    or exists(select 1 from public.inventory_session_assets where inventory_session_id = new.inventory_session_id and asset_number_snapshot = new.asset_number)
  ) then raise exception 'O bem já integra a listagem oficial aplicável'; end if;
  return new;
end
$$;
create trigger unlisted_guard before insert or update on public.unlisted_assets for each row execute function private.unlisted_guard();

create function public.log_export(unit_id uuid, session_id uuid, kind text, format text, file_name text, filters jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_admin(unit_id);
  insert into public.export_logs(organizational_unit_id,inventory_session_id,export_type,file_format,filename,applied_filters)
  values(unit_id,session_id,kind,format,file_name,filters);
end
$$;

create function public.set_membership_active(unit_id uuid, membership_id uuid, enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_admin(unit_id);
  update public.unit_memberships set active = enabled
  where organizational_unit_id = unit_id and id = membership_id and user_id <> auth.uid() and role = 'admin';
  if not found then raise exception 'Vínculo indisponível'; end if;
end
$$;

revoke execute on function public.create_inventory(uuid,text,integer,text,timestamptz,timestamptz),
  public.transition_inventory(uuid,public.inventory_status,text),
  public.save_inventory_check(uuid,integer,boolean,public.conservation,public.destination,public.identification,uuid,uuid,uuid,text),
  public.import_siad(uuid,text,text,jsonb,jsonb,uuid), public.log_export(uuid,uuid,text,text,text,jsonb),
  public.set_membership_active(uuid,uuid,boolean) from public, anon;
grant execute on function public.create_inventory(uuid,text,integer,text,timestamptz,timestamptz) to authenticated;
grant execute on function public.transition_inventory(uuid,public.inventory_status,text) to authenticated;
grant execute on function public.save_inventory_check(uuid,integer,boolean,public.conservation,public.destination,public.identification,uuid,uuid,uuid,text) to authenticated;
grant execute on function public.import_siad(uuid,text,text,jsonb,jsonb,uuid) to authenticated;
grant execute on function public.log_export(uuid,uuid,text,text,text,jsonb) to authenticated;
grant execute on function public.set_membership_active(uuid,uuid,boolean) to authenticated;


revoke update(status,reconciled_asset_id) on public.unlisted_assets from authenticated;

create or replace function private.session_guard() returns trigger language plpgsql security definer set search_path = '' as $$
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
  if not found then raise exception 'A conferência não aceita esta alteração'; end if;
  if tg_table_name = 'unlisted_assets' and current_status in ('completed','archived') and tg_op = 'UPDATE' then
    if new.status = 'reconciled' and old.status <> 'reconciled'
      and (to_jsonb(new) - array['status','reconciled_asset_id','updated_at']) = (to_jsonb(old) - array['status','reconciled_asset_id','updated_at'])
    then return new; end if;
  end if;
  if current_status in ('completed','archived') or (tg_table_name = 'unlisted_assets' and current_status <> 'active')
  then raise exception 'A conferência não aceita esta alteração'; end if;
  return new;
end
$$;

create function public.review_unlisted(unit_id uuid, record_id uuid, target text, match_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_admin(unit_id);
  update public.unlisted_assets set status=target,reconciled_asset_id=case when target='reconciled' then match_id else null end
  where organizational_unit_id=unit_id and id=record_id;
  if not found then raise exception 'Bem indisponível'; end if;
end
$$;

create function public.official_export_rows(unit_id uuid, session_id uuid) returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'snapshot',coalesce((select jsonb_agg(to_jsonb(a) order by a.source_order,a.id)
      from public.inventory_session_assets a where a.inventory_session_id=s.id),'[]'),
    'checks',coalesce((select jsonb_agg(to_jsonb(c))
      from public.inventory_checks c where c.inventory_session_id=s.id),'[]'),
    'extras',coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at,e.id)
      from public.unlisted_assets e where e.inventory_session_id=s.id),'[]')
  )
  from public.inventory_sessions s where s.id=session_id and s.organizational_unit_id=unit_id and s.status<>'draft'
$$;

create function public.log_access(unit_id uuid, event text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_admin(unit_id);
  if event not in ('login','logout') or event is null then raise exception 'Evento inválido'; end if;
  insert into public.audit_logs(organizational_unit_id,actor_id,action,entity_type,entity_id)
  values(unit_id,auth.uid(),event,'profiles',auth.uid());
end
$$;

revoke execute on function public.review_unlisted(uuid,uuid,text,uuid),public.official_export_rows(uuid,uuid),public.log_access(uuid,text) from public,anon;
grant execute on function public.review_unlisted(uuid,uuid,text,uuid),public.official_export_rows(uuid,uuid),public.log_access(uuid,text) to authenticated;

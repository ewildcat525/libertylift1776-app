-- Deleting one set. Clients cannot write pushup_logs directly (the season
-- model revoked insert/update/delete), so the native app's per-set delete and
-- undo need a server path, the same way log_pushups is the one way in.
-- The season write-window and stats triggers on pushup_logs still apply.
create or replace function public.delete_pushup_log(p_log_id uuid)
returns json as $$
declare
  v_user uuid := (select auth.uid());
  v_deleted integer;
begin
  if v_user is null then
    raise exception 'Sign in to edit your log.' using errcode = '28000';
  end if;

  delete from public.pushup_logs
  where id = p_log_id and user_id = v_user;

  get diagnostics v_deleted = row_count;

  return json_build_object('log_id', p_log_id, 'deleted', v_deleted);
end;
$$ language plpgsql security definer set search_path = '';

revoke all on function public.delete_pushup_log(uuid) from public;
grant execute on function public.delete_pushup_log(uuid) to authenticated;

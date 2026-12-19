-- claude_project_set_voice: service role sets, clears and validates a route's voice.
begin;
do $$
declare
  v_route uuid;
  v_out text;
begin
  insert into public.carmen_project_routes (tenant_id, owner_user_id, trigger_word, label, cloud_session_id)
  values ((select id from public.tenants limit 1), (select id from auth.users limit 1), 'qa-voice', 'QA', 'session_qavoice')
  returning id into v_route;
  v_out := public.claude_project_set_voice(v_route, '  Yael ');
  assert v_out = 'yael', 'voice is lowercased and trimmed';
  assert (select voice from public.carmen_project_routes where id = v_route) = 'yael';
  v_out := public.claude_project_set_voice(v_route, '');
  assert v_out is null, 'empty clears the voice';
  begin
    perform public.claude_project_set_voice(v_route, 'bad voice!');
    assert false, 'an invalid voice is refused';
  exception when check_violation then null;
  end;
  begin
    perform public.claude_project_set_voice(gen_random_uuid(), 'yael');
    assert false, 'an unknown route is refused';
  exception when others then
    assert sqlerrm not like '%assert%';
  end;
end $$;
select has_function_privilege('authenticated', 'public.claude_project_set_voice(uuid,text)', 'execute') as auth_can,
       has_function_privilege('service_role', 'public.claude_project_set_voice(uuid,text)', 'execute') as service_can;
rollback;

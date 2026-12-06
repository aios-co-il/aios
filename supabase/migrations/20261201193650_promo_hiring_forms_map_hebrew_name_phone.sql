-- Applied directly to Production on 2026-12-01 and recorded in its migration
-- history; committed here verbatim so the Supabase integration can deploy again (AIO-706).
create or replace function public.maan_hiring_form_set_agency()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.facebook_form_id in ('2532757480536774', '1872325307547397') then
    select a.id into new.agency_id from agencies a
     where a.tenant_id = new.tenant_id and a.name = 'דרושים אנשי מכירות' limit 1;
    -- temporary: TI SWIM form uses Hebrew field keys that the importer doesn't map
    if coalesce(new.contact_name,'') = '' then new.contact_name := new.form_data->>'שם_מלא'; end if;
    if coalesce(new.phone,'') = '' then new.phone := new.form_data->>'מספר_טלפון'; end if;
  end if;
  return new;
end $$;

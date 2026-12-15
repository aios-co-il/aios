-- A client group level that also answers the client's campaign questions with
-- the report links its schedules already send (marketing agency pilot).
-- Only a row that hears its client (allow_client_contacts) may set it.
alter table public.carmen_client_group_access
  add column if not exists answer_client_reports boolean not null default false;

alter table public.carmen_client_group_access
  drop constraint if exists carmen_client_group_access_reports_need_contacts;

alter table public.carmen_client_group_access
  add constraint carmen_client_group_access_reports_need_contacts
  check (not answer_client_reports or allow_client_contacts);

comment on column public.carmen_client_group_access.answer_client_reports is
  'Carmen answers the group''s client with its report links when it asks about its campaigns; needs allow_client_contacts.';

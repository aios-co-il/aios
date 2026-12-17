# Meeting summaries via Grok Bot (מסכם פגישות)

Finished meeting transcripts are summarized by a tenant-configured **Grok Bot routine** before Claude, Cursor, or the platform model. Behavior matches the existing pipeline (`recording-pipeline` → `dispatchMeetingSummary` → persist); only the first external writer changes when enabled.

## Dispatch order

1. **Grok Bot** — tenant has `tenant_meeting_summary_grok.enabled`, webhook URL, and Vault secret (`api2.cursor.sh` only). The webhook targets David's external Grok routine, so **only super admins** may change URL or secret in Postgres; tenant owners/agency owners may read non-secret status fields only (see migration RLS on `tenant_meeting_summary_grok`).
2. **Claude meeting-summary thread** — unchanged (`claude-route.ts`).
3. **Cursor Direct** — unchanged (`cursor-dispatch.ts`).
4. **OpenRouter / OpenAI** — unchanged (`generate.ts`, `meeting-summary-sweep` for Claude timeouts).

If Grok does not submit within `fallback_minutes` (default 15), `meeting-summary-grok-sweep` sets `fallback_at` and the edge worker re-runs dispatch with `skipGrok: true` (Claude → Cursor → model).

## Open PR dependencies

| PR                                                                                              | Relation                                                                                                                                     |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| [#2333](https://github.com/aios-co-il/aios/pull/2333)                                           | `meeting_summary_tasks` → `public.tasks` sync; Grok `tasks[].owner_member_id` should be a tenant `campaigners.id` so sync works after merge. |
| [#2332](https://github.com/aios-co-il/aios/pull/2332)                                           | Canonical titles `client \| topic \| dd.mm.yy`; Grok should set `title` accordingly; persist updates `meeting_topic` when merged.            |
| [#2339](https://github.com/aios-co-il/aios/pull/2339)                                           | Extras + task persist fixes; Grok submit sends `extras` explicitly to skip a second model pass.                                              |
| [#2340](https://github.com/aios-co-il/aios/pull/2340)                                           | Re-summary task refresh; Grok path uses same `saveSummaryForTarget` + task upsert.                                                           |
| [#2330](https://github.com/aios-co-il/aios/pull/2330)                                           | Long-transcript model routing does not apply when Grok owns the summary.                                                                     |
| [#2310](https://github.com/aios-co-il/aios/pull/2310) / `20261216180000_project_route_grok_bot` | Vault + Bearer/HMAC webhook pattern reused for tenant settings.                                                                              |

**Merge order:** migration PR B → PR A (dispatch + persist + sweep) → PR C (UI). A and C are safe to review in parallel; they fail CI until B is on `develop`.

## Settings UI

Carmen **מוחות וחיבורים** (`BrainConnectionsTab`) shows `MeetingSummaryGrokCard` only when `isSuperAdmin`. The `meeting-summary-grok-settings` edge calls `requireProjectRouteOwner` (super admin + tenant membership). Tenant owners see read-only status via RLS if exposed elsewhere; they cannot edit webhook URL or secret.

## MCP role

Grok Bot calls Supabase MCP `execute_sql` with **service_role** (same as `claude_send_as_david`):

- `select public.get_meeting_summary_job(job_id, token);`
- `select public.submit_meeting_summary(job_id, token, payload::jsonb);`

`tenant_id` is always taken from the job row, never from the payload.

## Webhook POST (AIOS → Grok)

`POST` configured URL with `Content-Type: application/json`, `Authorization: Bearer <secret>` or HMAC on the raw body (`X-Hub-Signature-256: sha256=…`).

```json
{
  "kind": "meeting_summary",
  "job_id": "uuid",
  "tenant_id": "uuid",
  "recording_id": "uuid",
  "job_token": "opaque-one-time-token",
  "transcript": "full text when under ~100k chars, else null",
  "transcript_via_rpc": true,
  "summary_job": {
    "purpose": "meeting_summary",
    "recording_id": "…",
    "target_type": "client",
    "target_id": "…",
    "target_name": "…",
    "tenant_id": "…",
    "created_by": "…",
    "client_id": "…",
    "brief_source": "zoom_meeting",
    "assign_client_from_summary": false
  },
  "meeting": {
    "calendar_title": "…",
    "date": "2026-12-17T10:00:00.000Z",
    "host_email": "…",
    "participants": [{ "name": "…", "email": "…" }],
    "recording_info": "נושא הפגישה: …\nתאריך: …\nמשך: …"
  },
  "title_format": "<client> | <topic> | dd.mm.yy",
  "template_sections": "…",
  "clients": [{ "id": "uuid", "name": "…", "emails": ["…"], "domains": ["…"] }],
  "team_members": [{ "id": "uuid", "name": "…", "email": "…" }]
}
```

When `transcript_via_rpc` is true, the routine loads the transcript from `get_meeting_summary_job`.

## RPC signatures

```sql
-- Returns job context after token check; single-use read is allowed until submit consumes the token.
get_meeting_summary_job(p_job_id uuid, p_token text) returns jsonb;

-- Validates token (not expired, not consumed), tenant-owned ids, queues persist; returns { "ok": true }.
submit_meeting_summary(p_job_id uuid, p_token text, p_payload jsonb) returns jsonb;
```

`p_payload` shape:

```json
{
  "client_id": "uuid",
  "title": "לקוח | נושא | 17.12.26",
  "summary_md": "## תקציר מנהלים\n…",
  "extras": {
    "short": "…",
    "tasks": [
      { "title": "…", "owner": "…", "due_date": "2026-12-20", "due_text": null }
    ]
  },
  "tasks": [
    {
      "title": "…",
      "owner_member_id": "uuid-or-null",
      "owner_text": "…",
      "due_date": "2026-12-20"
    }
  ]
}
```

`meeting_summary_grok_job_start` is **service_role only** (edge dispatch); not exposed to MCP.

## Logging

Structured JSON lines use scope `meeting-summary-grok` (`meeting-pipeline-log.ts`): `step`, `tenant_id`, `recording_id`, `job_id`, `outcome`.

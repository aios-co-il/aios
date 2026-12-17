# WhatsApp flow audit (Manus / AIOS gateway)

Measured map of the production path **WhatsApp message in → gateway → AIOS webhooks → routing → agent → persistence → outbound send → delivery**, plus Green API (operator mirror) and the separate **aios-co-il/wa-gateway** service.  
Last verified against repo `develop` and **wa-gateway** `main` (2026-12-17).

## Environment matrix (edge secrets)

| Secret                                 | Where used                                                | Purpose                                                                                     | If missing / wrong                                                                                     |
| -------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `WA_GATEWAY_URL`                       | `wa-gateway-sso`, allowlist derivation (`gateway-env.ts`) | Canonical AIOS gateway origin for SSO and **automatic allowlist** of `settings.gateway_url` | SSO menu error; line `gateway_url` to AIOS host **rejected** unless also in `WA_GATEWAY_ALLOWED_HOSTS` |
| `WA_GATEWAY_ALLOWED_HOSTS`             | `gateway-env.ts`                                          | Extra comma-separated hostnames allowed in line settings                                    | Host not listed → **422** on send (no silent fallback to Manus)                                        |
| `MANUS_GATEWAY_URL`                    | `manage-manus-wa`, `manus-wa-sync-groups-core.mjs`        | Override default Manus gateway base for admin/worker paths                                  | Wrong host → admin/status calls hit wrong server                                                       |
| `MANUS_GATEWAY_WORKER_SECRET`          | `manage-manus-wa/line-gateway.ts`                         | Admin API on Manus gateway                                                                  | 401 on instance create / admin                                                                         |
| `SUPABASE_*`                           | All edge functions                                        | Auth + DB                                                                                   | Universal failure                                                                                      |
| Per-line `tenant_integrations.api_key` | `send-manus-wa-message`, reactions                        | Gateway `X-Api-Key`                                                                         | **401 Invalid API key** at gateway                                                                     |
| Per-line `settings.gateway_url`        | `resolveLineGatewayUrl`                                   | Which gateway receives sends for that line                                                  | Misconfig → 422 / inbound ignored `gateway_misconfigured`                                              |
| Per-line `settings.instance_id`        | Webhook routing, sends                                    | Instance binding                                                                            | 404 **No active manus_wa integration**                                                                 |
| Per-line `settings.webhook_secret`     | `manus-wa-webhook/webhook-secret.ts`                      | Validates inbound from gateway                                                              | 200 ignore `secret_mismatch` (webhook kept alive)                                                      |
| Green API webhook token                | `green-api-webhook/webhook-auth.ts`                       | Bearer on operator mirror webhook                                                           | 401 when token stored; **accepted tokenless** when no token row (rollout)                              |

## Flow map by hop

### H1 — WhatsApp ↔ gateway (wa-gateway worker)

| Item               | Detail                                                                                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code               | `wa-gateway/app/server/whatsapp/sessionManager.ts` (inbound forward), `worker/index.js` (Baileys), `app/server/whatsapp/apiRoutes.ts` (outbound REST) |
| Inbound            | Worker receives message → POST `instance.webhookUrl` with `X-WA-Gateway-Secret`                                                                       |
| Outbound           | `POST /api/v1/instances/:id/send/text                                                                                                                 | group`with`X-Api-Key` |
| Failures           | No webhook URL → drop silently; webhook POST failure logged in gateway; API key 401 **Invalid API key**                                               |
| Logging            | Gateway: `[API]`, `[Connection webhook]` structured; uses `x-request-id` on sends                                                                     |
| Surfaced to tenant | Gateway UI / instance logs only until AIOS webhook runs                                                                                               |

### H2 — Gateway → `manus-wa-webhook`

| Item        | Detail                                                                                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code        | `supabase/functions/manus-wa-webhook/index.ts` (~628–720 auth, ~700+ processing)                                                                                                |
| Env         | Instance must match `tenant_integrations.settings.instance_id`, `is_active=true`, `integration_type=manus_wa`                                                                   |
| Failures    | Missing `instanceId` → 400; unknown instance → **404** logged; secret mismatch → **200 ignored**; **gateway_url not allowed** → **200 `gateway_misconfigured`** + `wa_flow` log |
| Logging     | `inbound.accepted` / `inbound.gateway_rejected` JSON (`wa-flow-log.ts`); legacy `console.error` for 404                                                                         |
| Correlation | `wa_trace_id` = `messageId` or UUID on payload                                                                                                                                  |

### H3 — Webhook routing (private / group / Carmen / projects)

| Item                   | Detail                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| Private project routes | `_shared/project-routes/private.ts` → `routePrivateToProject`, ack via `postManusWaSend`                      |
| Group projects         | `_shared/project-routes/group.ts`                                                                             |
| Carmen                 | `_shared/carmen/whatsapp-session/handle-message.ts`                                                           |
| Green API parallel     | `green-api-webhook` → same `handleCarmenMessage` with `sourceChannel: operator_mirror`                        |
| Failures               | Project route errors → **fall through to Carmen** (logged); ack send failure → `console.error` only           |
| Logging                | `[project-routes]`, `[carmen-private]`, `[carmen-group]`; reactions via `manus-wa-webhook/inbound-message.ts` |
| Multi-tenant           | `tenant_id` from integration row only                                                                         |

### H4 — Agent run & reply persistence

| Item                                 | Detail                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Carmen WA                            | `runCarmenAI` / session tables `carmen_whatsapp_sessions`                                         |
| Agent channel (Lilo / Grok projects) | `_shared/agent-channel/ingest.ts` → `ai_conversation_messages` with `correlation_id` = session id |
| Failures                             | Agent errors → session outcome `error`; DB write failures logged                                  |
| WhatsApp not sent banner             | `_shared/agent-channel/ingest/whatsapp-reply.ts` system row when `deliverWhatsAppReply` fails     |

### H5 — Outbound send (`send-manus-wa-message`)

| Item         | Detail                                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------------------- |
| Code         | `supabase/functions/send-manus-wa-message/index.ts`                                                       |
| URL          | `resolveLineGatewayUrl(settings)` — **throws → 422 `gateway_url_misconfigured`** (no Manus fallback)      |
| Auth         | User JWT or service role + `senderUserId`; `sender-access.ts`, client send guard                          |
| Staging      | `integration-guard.ts` → 403 `blocked_by_staging_safe_mode`                                               |
| Gateway POST | `X-Api-Key: integ.api_key`; timeout → **202 delivery unknown** (no retry)                                 |
| Logging      | `wa_flow` hops: `outbound_send.start`, `outbound_send.gateway_response`, `outbound_send.gateway_rejected` |
| Correlation  | Body `waTraceId` + header `X-Wa-Trace-Id`                                                                 |

### H6 — Carmen reply dispatch

| Item     | Detail                                                                       |
| -------- | ---------------------------------------------------------------------------- |
| Code     | `_shared/carmen/whatsapp-session/reply-send.ts` → invokes send edge function |
| Failures | No action step → `false` (no fallback); HTTP error logged                    |
| Logging  | `carmen_reply.dispatch` with `wa_trace_id`                                   |

### H7 — Delivery confirmation

| Item       | Detail                                                         |
| ---------- | -------------------------------------------------------------- |
| Manus path | Gateway may emit `message_ack` → `manus-wa-webhook` ACK branch |
| CRM        | `chat_messages` insert on successful send                      |
| Green API  | Provider status webhooks (separate handler)                    |

## Failure inventory

| ID  | Severity | Symptom                             | Root cause                                                                              | Fixed in PR?                                  | Ops / config                                                                                                                            |
| --- | -------- | ----------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | **P0**   | 401 on send after allowlist warning | `gateway_url` pointed at AIOS gateway but send fell back to Manus URL with AIOS api_key | **Yes** — fail loud 422                       | Set `WA_GATEWAY_URL=https://wa-gateway-eta.vercel.app` and/or `WA_GATEWAY_ALLOWED_HOSTS=wa-gateway-eta.vercel.app` on **prod** Supabase |
| F2  | **P1**   | Allowlist drift vs SSO URL          | `WA_GATEWAY_ALLOWED_HOSTS` not derived from `WA_GATEWAY_URL`                            | **Yes** — auto-allow `WA_GATEWAY_URL` host    | Keep `WA_GATEWAY_URL` aligned with deployed gateway                                                                                     |
| F3  | **P1**   | 404 unknown instance                | Stale `instance_id`, inactive integration, wrong tenant                                 | Partial — clearer logs                        | DB: verify `tenant_integrations` row for instance                                                                                       |
| F4  | **P2**   | Green API webhook unauthenticated   | `no_token_stored` rollout accepts all calls                                             | Documented                                    | Run configure-green-api / store token per line                                                                                          |
| F5  | **P2**   | Reply saved, not sent               | `send-manus-wa-message` failed after agent                                              | Partial — trace + 422                         | Fix F1; watch `whatsapp_reply_failed` actions                                                                                           |
| F6  | **P2**   | Reactions fail same as sends        | `inbound-message.ts` uses same `gatewayOf`                                              | **Yes** with F1                               | Same as F1                                                                                                                              |
| F7  | **P3**   | Health probe false negatives        | Status check against wrong host                                                         | **Yes** — preflight `whatsapp_gateway_config` | `carmen-health-probe` rows in `service_health_checks`                                                                                   |
| F8  | **P3**   | Duplicate sends on retry            | Fetch timeout after gateway accepted                                                    | By design 202                                 | Do not retry blindly                                                                                                                    |

## 2026-12-17 production incident (marketingcaptain / Lilo)

1. Inbound OK via `manus-wa-webhook` (instance `KBjyKUg8hX6KZHS3`).
2. Agent reply persisted (`ai_conversation_messages`).
3. Log: `[wa-gateway] gateway_url host "wa-gateway-eta.vercel.app" is not allowed; using the default`.
4. `send-manus-wa-message` POST to `whatsappgw-pzpyrrww.manus.space` → **401 Invalid API key** (key issued by AIOS gateway).
5. System row: not sent to WhatsApp (`whatsapp-reply.ts`).
6. **Remediation:** prod `WA_GATEWAY_ALLOWED_HOSTS` / `WA_GATEWAY_URL`; code now **refuses** step 4 instead of silent fallback.

## Health & preflight

| Check                   | Code                                                    | Visible                                                   |
| ----------------------- | ------------------------------------------------------- | --------------------------------------------------------- |
| Gateway config per line | `carmen-health-probe/probes/whatsapp-gateway-config.ts` | `service_health_checks.service = whatsapp_gateway_config` |
| Gateway reachability    | `probes/whatsapp-lines.ts`                              | `service = whatsapp`                                      |
| Structured startup      | `inspectLineGatewaySettings`                            | Logs `[wa-gateway-preflight]` on probe                    |

## Tracing

One inbound message should share `wa_trace_id` across:

1. `manus-wa-webhook` — `inbound.accepted`
2. `carmen_reply.dispatch` — Carmen outbound
3. `send-manus-wa-message` — `outbound_send.*`

Search Supabase function logs for `"event":"wa_flow"` and the trace id (message id when present). Agent-channel replies also set `correlation_id` on conversation messages (session uuid).

## Tests added

- Unit: `line-gateway-url.test.ts` (incident scenario), `gateway-env`, `gateway-config-preflight`, `wa-flow-log`, `send-result`, `send-manus-wa-message/gateway-config.test.ts`
- Regression: disallowed `gateway_url` never hits Manus gateway fetch

## wa-gateway repo (receive/send summary)

- **Receive:** Baileys worker → HTTP POST to configured `webhookUrl` per instance (`connectionEvents.ts`, `sessionManager.ts`).
- **Send:** Express `apiRoutes.ts` validates `X-Api-Key`, enqueues to worker outbox.
- **Auth mismatch:** API keys are per-instance in gateway DB; AIOS must call the **same origin** that issued the key.

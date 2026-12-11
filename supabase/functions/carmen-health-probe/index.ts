// Periodic infrastructure health probe for the Carmen Command Center.
// Invoked by pg_cron (see migration 20260722160000_service_health_checks.sql).
// Writes one row per service into service_health_checks; keeps 7 days of history.
// deploy: recall meeting-bot credit canary (2026-08-26)
// Request flow: handler.ts; one file per probe in probes/; digest delivery: deliveries.ts.
import { handleProbe } from "./handler.ts";

Deno.serve(handleProbe);

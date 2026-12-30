/**
 * Cron, every 5 minutes: tells one manager when a client's Meta ad account
 * stops (unpaid balance, disabled, closed, spend cap reached, ads waiting for
 * billing details) and when it runs again. Only the account's own state is
 * read; fb-campaign-monitor keeps the full 2-hourly scan.
 */
import { serviceClient } from "../_shared/supabase-clients.ts";
import { createAdAccountWatchHandler } from "./handler.ts";

Deno.serve(
  createAdAccountWatchHandler({
    db: serviceClient,
    env: (name) => Deno.env.get(name),
  }),
);

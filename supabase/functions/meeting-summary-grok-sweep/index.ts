import { createGrokSweepHandler } from "./handler.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";

const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

function edgeWaitUntil(work: Promise<unknown>): void {
  const runtime = (
    globalThis as {
      EdgeRuntime?: { waitUntil?: (p: Promise<unknown>) => void };
    }
  ).EdgeRuntime;
  runtime?.waitUntil?.(work);
}

Deno.serve(
  createGrokSweepHandler({
    isServiceCaller: (req) =>
      req.headers.get("Authorization") === `Bearer ${serviceKey}`,
    admin: serviceClient,
    waitUntil: edgeWaitUntil,
  }),
);

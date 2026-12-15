// Fetch a fresh Ahrefs snapshot (overview + organic keywords) for a given
// domain and persist it via the ahrefs-webhook so all downstream side-effects
// (SEO crm_table auto-creation, crm_records seeding) happen in one place.
import { handleRequest } from "./handler.ts";

Deno.serve(handleRequest);

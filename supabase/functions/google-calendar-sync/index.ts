// Pulls incremental changes from Google Calendar (primary calendar) and applies
// them to local tasks linked via tasks.google_calendar_event_id.
//
// Invoked by:
//   - google-calendar-webhook (Google push notifications)
//   - cron-renew-calendar-watches (periodic safety net)
//   - manual call from the client (optional)
//
// Auth model:
//   - Service role can call directly with { user_id }.
//   - Authenticated users can call with no body to sync their own calendar.

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { handleCalendarSync } from "./handler.ts";

serve(handleCalendarSync);

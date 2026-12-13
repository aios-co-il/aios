import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { handleCalendarWatch } from "./handler.ts";

serve(handleCalendarWatch);

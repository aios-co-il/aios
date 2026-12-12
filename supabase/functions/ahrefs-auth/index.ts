// Ahrefs connection for the signed-in user: test/connect, status, disconnect
// and organic-keywords lookups with the platform API key.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleAhrefsAuth } from "./handler.ts";

serve(handleAhrefsAuth);

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { serviceRoleClient, userClient } from "./clients.ts";
import { createHandler } from "./request.ts";

serve(createHandler({ userClient, adminClient: serviceRoleClient }));

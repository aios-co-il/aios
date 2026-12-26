import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

import { handleGoalExecutionCenter } from "./handler.ts";

serve(handleGoalExecutionCenter);

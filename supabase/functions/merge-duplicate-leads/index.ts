import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { handleMergeDuplicates } from "./handler.ts";

serve(handleMergeDuplicates);

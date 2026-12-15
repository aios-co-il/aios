// redeploy trigger: rebundle _shared/ai.ts OpenAI key fallback (env secret → llm integration)
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { handleTranscribe } from "./handler.ts";

serve(handleTranscribe);

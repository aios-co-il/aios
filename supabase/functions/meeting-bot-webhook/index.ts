import { handleRecallWebhook } from "./handler.ts";

Deno.serve(handleRecallWebhook);

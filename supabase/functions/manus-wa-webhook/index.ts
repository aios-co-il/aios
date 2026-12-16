import { handleManusPayload } from "./handler.ts";
import { createWebhookHandler } from "./request-handler.ts";

Deno.serve(createWebhookHandler(handleManusPayload));

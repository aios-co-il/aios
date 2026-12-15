import { z } from "npm:zod@3.25.76";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { RunBody } from "../run/contracts.ts";
import type { Surface } from "../surface.ts";
import type { RunInputs } from "../run/contracts.ts";

import type {} from "../../_shared/edge-runtime.d.ts";
import { corsHeaders } from "../runtime.ts";
import { handleRunAgent } from "../run/handle.ts";
import { createReplyRecorder } from "../../_shared/carmen/background-reply.ts";
import { parseReplyKey } from "../../_shared/carmen/background-reply.ts";
import { saveCarmenReply } from "../../_shared/carmen/background-reply.ts";

/** Continues the turn and reply recording even when the SSE writer disconnects. */
export function createAgentStream(
  input: AgentStreamInput,
  dependencies: AgentStreamDependencies = {
    handleRunAgent,
    saveCarmenReply,
  },
): Response {
  const {
    req,
    supabase,
    bodyJson,
    surface,
    authKind,
    brainEngine,
    internalTail,
  } = input;

  // Streaming mode: AIOS-compatible SSE.
  // Events emitted: {type:'tool_call',tool,args}, {type:'token',content}, {type:'done',...}
  // The turn keeps running after the client disconnects (closed chat panel,
  // reloaded tab), and the server saves the answer (_shared/carmen/background-reply).
  const enc = new TextEncoder();

  const recorder = createReplyRecorder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      function emit(obj: unknown) {
        const event = recordedEventSchema.safeParse(obj);
        if (event.success) {
          recorder.observe(event.data);
        }

        try {
          controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));
        } catch {
          /* client gone: keep working, the reply is saved below */
        }
      }
      const turn = (async () => {
        let final: FinalRunPayload = {};

        try {
          const resp = await dependencies.handleRunAgent(
            supabase,
            bodyJson,
            surface,
            emit,
            brainEngine,
            {
              authKind: authKind,
              origin: req.headers.get("origin"),
            },
            internalTail,
          );

          try {
            final = finalRunPayloadSchema.parse(await resp.json());
          } catch (error) {
            console.error("[AGENT] Final response JSON parsing failed:", error);
          }

          emit({
            type: "done",
            success: final.success !== false,
            output: final.output,
            tools_used: final.tools_used,
            error: final.error,
            device_action: final.device_action,
          });
        } catch (e) {
          emit({
            type: "error",
            error: (e as Error | null)?.message || String(e),
          });
          emit({
            type: "done",
            success: false,
            error: (e as Error | null)?.message || String(e),
          });
        } finally {
          try {
            controller.close();
          } catch {
            /* ignore */
          }
        }

        // Only the chat that sent a reply_key gets its answer saved here; the
        // other streaming callers keep saving their own replies.
        const replyKey = parseReplyKey(bodyJson.reply_key);

        if (
          surface === "internal_chat" &&
          replyKey &&
          recorder.conversationId
        ) {
          await dependencies
            .saveCarmenReply(supabase, {
              conversationId: recorder.conversationId,
              content: recorder.reply(final.output),
              replyKey,
            })
            .catch((e) => console.error("[carmen] reply save failed:", e));
        }
      })();

      if (typeof EdgeRuntime !== "undefined") {
        EdgeRuntime.waitUntil(turn);
      }

      await turn;
    },
  });

  return new Response(stream, {
    headers: {
      ...corsHeaders,
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

// Only the recorder projection is parsed; the original event is forwarded intact.
const recordedEventSchema = z.object({
  type: z.string().optional().catch(undefined),
  id: z.unknown(),
  content: z.unknown(),
});

const finalRunPayloadSchema = z
  .object({
    success: z.boolean().optional().catch(undefined),
    output: z.string().optional().catch(undefined),
    tools_used: z.array(z.string()).optional().catch(undefined),
    error: z.string().optional().catch(undefined),
    device_action: z
      .object({ action_id: z.string(), tool: z.string() })
      .passthrough()
      .optional()
      .catch(undefined),
  })
  .catch({});

type FinalRunPayload = z.infer<typeof finalRunPayloadSchema>;

export interface AgentStreamInput {
  req: Request;
  supabase: DbClient;
  bodyJson: RunBody;
  surface: Surface;
  authKind: string;
  brainEngine?: RunInputs["brainEngine"];
  internalTail?: RunInputs["internalTail"];
}

export interface AgentStreamDependencies {
  handleRunAgent: typeof handleRunAgent;
  saveCarmenReply: typeof saveCarmenReply;
}

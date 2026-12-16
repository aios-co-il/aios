import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import { assertEquals } from "jsr:@std/assert@1";

for (const rejectWrite of [false, true]) {
  Deno.test(
    `learning validates optional types and reports only saved facts (write rejected: ${rejectWrite})`,
    async () => {
      const savedServe = Object.getOwnPropertyDescriptor(Deno, "serve");
      if (!savedServe) {
        throw new Error("Deno.serve is unavailable");
      }
      const originalFetch = globalThis.fetch;
      const keys = [
        "SUPABASE_URL",
        "SUPABASE_SERVICE_ROLE_KEY",
        "OPENAI_API_KEY",
      ];
      const previous = keys.map((key) => Deno.env.get(key));
      let episodes = 0;
      const pointerTypes: Array<unknown> = [];
      Object.defineProperty(Deno, "serve", {
        configurable: true,
        value: () => ({}),
      });
      Deno.env.set("SUPABASE_URL", "https://learning.test");
      Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service-test-key");
      Deno.env.set(
        "OPENAI_API_KEY",
        "sk-test-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      );
      globalThis.fetch = async (input, init) => {
        const request = new Request(input, init);
        const url = new URL(request.url);
        if (url.pathname.endsWith("/chat/completions")) {
          return Response.json({
            choices: [
              {
                message: {
                  tool_calls: [
                    {
                      function: {
                        arguments: JSON.stringify({
                          what_worked: [],
                          what_failed: [],
                          facts: [
                            { fact: "Keep this fact" },
                            {
                              entity_type: "chat_message",
                              fact: "Private chat fact",
                            },
                            { entity_type: "task", fact: "Private task fact" },
                          ],
                          explicit_instructions: [],
                          style_preferences: [],
                          session_summary: "Summary",
                          quality_score: 3,
                          task_type: 42,
                        }),
                      },
                    },
                  ],
                },
              },
            ],
          });
        }
        if (url.pathname.endsWith("/embeddings")) {
          return Response.json({ data: [{ embedding: [0.1, 0.2] }] });
        }
        if (url.pathname.endsWith("/carmen_whatsapp_sessions")) {
          return Response.json([
            {
              id: "session",
              tenant_id: "tenant",
              conversation_history: [
                { role: "user", content: "Question" },
                { role: "assistant", content: "Answer" },
              ],
              user_id: null,
              sender_name: "Sender",
              phone: null,
              chat_id: null,
              last_message_at: "2026-12-16",
              ended_at: null,
              created_at: "2026-12-16",
            },
          ]);
        }
        if (url.pathname.endsWith("/carmen_memory_episodes")) {
          if (request.method === "GET") {
            return Response.json([]);
          }
          episodes++;
          return Response.json([], { status: 201 });
        }
        if (url.pathname.endsWith("/carmen_memory_pointers")) {
          const row = await request.json();
          pointerTypes.push(row.metadata.task_type);
          return rejectWrite
            ? Response.json({ message: "Rejected" }, { status: 400 })
            : Response.json([], { status: 201 });
        }
        throw new Error(`Unexpected test request: ${url.pathname}`);
      };

      try {
        const { handleLearning } = await import("./index.ts");
        const client = createClient<Database>(
          "https://learning.test",
          "service-test-key",
          { auth: { autoRefreshToken: false, persistSession: false } },
        );

        const response = await handleLearning(
          new Request("https://learning.test/session", {
            method: "POST",
            body: JSON.stringify({ session_id: "session" }),
          }),
          () => client,
        );

        assertEquals(response.status, 200);
        assertEquals(episodes, 1);
        const body = await response.json();
        assertEquals(body.counts.facts, rejectWrite ? 0 : 1);
        assertEquals(body.counts.excluded_facts, 2);
        assertEquals(pointerTypes, ["other"]);
      } finally {
        globalThis.fetch = originalFetch;
        Object.defineProperty(Deno, "serve", savedServe);
        keys.forEach((key, i) =>
          previous[i] === undefined
            ? Deno.env.delete(key)
            : Deno.env.set(key, previous[i]),
        );
      }
    },
  );
}

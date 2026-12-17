import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import { assertEquals } from "jsr:@std/assert@1";

for (const scenario of [
  "saved",
  "reject-first",
  "invalid-history",
  "invalid-app-history",
] as const) {
  Deno.test(
    `learning preserves fact positions and contains malformed history: ${scenario}`,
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
      const paths: Array<string> = [];
      const stored = new Map([
        ["learned_facts/session/1", "Fact A"],
        ["learned_facts/session/2", "Fact B"],
      ]);
      let aiRequests = 0;
      let episodeMutations = 0;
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
          aiRequests++;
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
                            { entity_type: "task", fact: "Private task fact" },
                            {
                              entity_type: "client",
                              entity_id: "client",
                              fact: "Fact A",
                            },
                            {
                              entity_type: "client",
                              entity_id: "client",
                              fact: "Fact B",
                            },
                            {
                              entity_type: "chat_message",
                              fact: "Private chat fact",
                            },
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
          aiRequests++;
          return Response.json({ data: [{ embedding: [0.1, 0.2] }] });
        }
        if (url.pathname.endsWith("/ai_conversations")) {
          return Response.json([
            {
              id: "conversation",
              tenant_id: "tenant",
              user_id: "owner",
              title: "Private",
              messages: [{ role: "user", content: "Private" }, null],
            },
          ]);
        }
        if (url.pathname.endsWith("/carmen_whatsapp_sessions")) {
          return Response.json([
            {
              id: "session",
              tenant_id: "tenant",
              conversation_history:
                scenario === "invalid-history"
                  ? [{ role: "user", content: "Private" }, null]
                  : [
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
            return Response.json({ id: "prior-episode" });
          }
          episodeMutations++;
          if (request.method === "POST") {
            episodes++;
          }
          return Response.json([], { status: 201 });
        }
        if (url.pathname.endsWith("/carmen_memory_pointers")) {
          const row = await request.json();
          pointerTypes.push(row.metadata.task_type);
          paths.push(row.path);
          if (scenario === "reject-first" && paths.length === 1) {
            return Response.json({ message: "Rejected" }, { status: 400 });
          }
          stored.set(row.path, row.summary);
          return Response.json([], { status: 201 });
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
            body: JSON.stringify(
              scenario === "invalid-app-history"
                ? { ai_conversation_id: "conversation", force: true }
                : { session_id: "session", force: true },
            ),
          }),
          () => client,
        );

        if (
          scenario === "invalid-history" ||
          scenario === "invalid-app-history"
        ) {
          assertEquals(response.status, 500);
          assertEquals(aiRequests, 0);
          assertEquals(episodeMutations, 0);
          assertEquals(paths, []);
        } else {
          assertEquals(response.status, 200);
          assertEquals(episodes, 1);
          const body = await response.json();
          assertEquals(body.counts.facts, scenario === "reject-first" ? 1 : 2);
          assertEquals(body.counts.excluded_facts, 2);
          assertEquals(pointerTypes, ["other", "other"]);
          assertEquals(paths, [
            "learned_facts/session/1",
            "learned_facts/session/2",
          ]);
        }
        assertEquals(
          [...stored],
          [
            ["learned_facts/session/1", "Fact A"],
            ["learned_facts/session/2", "Fact B"],
          ],
        );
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

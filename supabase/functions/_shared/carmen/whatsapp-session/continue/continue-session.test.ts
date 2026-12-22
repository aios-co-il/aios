import { assertEquals } from "jsr:@std/assert@1";

import type { DbClient } from "../../../supabase-clients.ts";
import type { CarmenSessionRow } from "../contracts.ts";
import type { CallerFacts, RoutedTurn } from "../turn/contracts.ts";
import { continueSession } from "./continue-session.ts";

Deno.test("continueSession failed voice note (aios#1672)", async (t) => {
  await t.step(
    "asks to resend directly without calling the AI brain",
    async () => {
      const sent: Array<string> = [];
      let touched = false;
      const supabase = {
        from(table: string) {
          if (table === "chat_messages") {
            return {
              select: () => ({
                eq: () => ({
                  eq: () => ({
                    eq: () => ({
                      not: () => ({
                        gte: () => ({
                          limit: () =>
                            Promise.resolve({ data: [], error: null }),
                        }),
                      }),
                    }),
                  }),
                }),
              }),
            };
          }
          if (table === "carmen_whatsapp_sessions") {
            return {
              update: () => ({
                eq: () => {
                  touched = true;
                  return Promise.resolve({ error: null });
                },
              }),
            };
          }
          throw new Error(`unexpected table: ${table}`);
        },
      } as unknown as DbClient;

      const turn = {
        ctx: {
          supabase,
          tenantId: "tenant-1",
          chatId: "972500000001@c.us",
          phoneNumber: "972500000001",
          messageText: "[הודעת קול · transcription_failed]",
          isIncoming: true,
          isManualOutgoing: false,
          isGroup: false,
        },
        supabase,
        chatId: "972500000001@c.us",
        cfg: { end_keyword: "סיימנו כרמן" },
        routedSend: (_to: string, message: string) => {
          sent.push(message);
          return Promise.resolve(true);
        },
      } as unknown as RoutedTurn;

      const session: CarmenSessionRow = {
        id: "session-1",
        agent_id: "agent-1",
        phone: "972500000001",
        sender_name: "David",
        end_keyword: "סיימנו כרמן",
        conversation_history: [],
        last_activity_at: new Date().toISOString(),
      };

      const caller: CallerFacts = {
        identityContext: "",
        callerPhone: "972500000001",
      };

      const result = await continueSession(turn, caller, session);

      assertEquals(result, { handled: true, outcome: "active" });
      assertEquals(sent, ["לא הצלחתי לתמלל, אפשר לשלוח שוב?"]);
      assertEquals(touched, true);
    },
  );
});

import { assertEquals } from "jsr:@std/assert@1";
import type { DbClient } from "../supabase-clients.ts";
import { loadMeetingBotAssistantName } from "./load-assistant.ts";

Deno.test(
  "loadMeetingBotAssistantName prefers the org character over the agent identity name",
  async () => {
    const tenantId = "t-org";
    const db = {
      from(table: string) {
        if (table === "ai_agents") {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            or() {
              return this;
            },
            limit() {
              return Promise.resolve({
                data: [
                  {
                    is_carmen: true,
                    name: "כרמן",
                    active: true,
                    metadata: {
                      visual_identity: { displayName: "לילו" },
                    },
                  },
                ],
                error: null,
              });
            },
          };
        }
        if (table === "carmen_persona_choices") {
          return chainMaybeSingle(null);
        }
        if (table === "carmen_personas") {
          return chainMaybeSingle(null);
        }
        if (table === "tenant_settings") {
          return chainMaybeSingle({ setting_value: { style: "minime" } });
        }
        throw new Error(`unexpected table ${table}`);
      },
    };
    assertEquals(
      await loadMeetingBotAssistantName(
        db as unknown as Pick<DbClient, "from">,
        tenantId,
      ),
      "מיני מי",
    );
  },
);

Deno.test(
  "loadMeetingBotAssistantName uses the org identity name when there is no org character",
  async () => {
    const tenantId = "t-org";
    const db = {
      from(table: string) {
        if (table === "ai_agents") {
          return {
            select() {
              return this;
            },
            eq() {
              return this;
            },
            or() {
              return this;
            },
            limit() {
              return Promise.resolve({
                data: [
                  {
                    is_carmen: true,
                    name: "כרמן",
                    active: true,
                    metadata: {
                      visual_identity: { displayName: "לילו" },
                    },
                  },
                ],
                error: null,
              });
            },
          };
        }
        if (table === "tenant_settings") {
          return chainMaybeSingle({ setting_value: { style: "orbs" } });
        }
        throw new Error(`unexpected table ${table}`);
      },
    };
    assertEquals(
      await loadMeetingBotAssistantName(
        db as unknown as Pick<DbClient, "from">,
        tenantId,
      ),
      "לילו",
    );
  },
);

function chainMaybeSingle(data: unknown) {
  const api = {
    select() {
      return api;
    },
    eq() {
      return api;
    },
    maybeSingle() {
      return Promise.resolve({ data, error: null });
    },
  };
  return api;
}

import { assertEquals } from "jsr:@std/assert@1";
import {
  matchTenantClaudeRoute,
  routesOnLine,
  type TenantClaudeRoute,
} from "./wake-word.ts";

const route: TenantClaudeRoute = {
  id: "r1",
  wake_word: "קלוד",
  allowed_phones: ["972501234567"],
  link: { integration_id: null, user_id: "u1" },
};

Deno.test(
  "matchTenantClaudeRoute wakes on the word from an allowed phone",
  () => {
    assertEquals(
      matchTenantClaudeRoute([route], "972501234567", "קלוד, מה המצב?")
        ?.message,
      "מה המצב?",
    );
    assertEquals(
      matchTenantClaudeRoute([route], "0501234567", " קלוד מה המצב")?.route.id,
      "r1",
    );
    assertEquals(
      matchTenantClaudeRoute([route], "972501234567", "קלוד")?.message,
      "",
    );
    assertEquals(
      matchTenantClaudeRoute(
        [{ ...route, wake_word: "Claude" }],
        "972501234567",
        "claude hi",
      )?.message,
      "hi",
    );
  },
);

Deno.test(
  "matchTenantClaudeRoute ignores other phones, words and word prefixes",
  () => {
    assertEquals(
      matchTenantClaudeRoute([route], "972509999999", "קלוד מה המצב"),
      null,
    );
    assertEquals(
      matchTenantClaudeRoute([route], "972501234567", "שלום קלוד"),
      null,
    );
    assertEquals(
      matchTenantClaudeRoute([route], "972501234567", "קלודיה"),
      null,
    );
    assertEquals(
      matchTenantClaudeRoute(
        [{ ...route, allowed_phones: [] }],
        "972501234567",
        "קלוד",
      ),
      null,
    );
  },
);

Deno.test(
  "matchTenantClaudeRoute reads past a voice marker, a greeting and Carmen's spellings",
  () => {
    const carmen = { ...route, wake_word: "כרמן" };
    for (const text of [
      "היי כרמן, מה המצב?",
      "🎤 כרמן, מה המצב?",
      "🎤 היי קרמן, מה המצב?",
      "קארמן מה המצב?",
    ]) {
      assertEquals(
        matchTenantClaudeRoute([carmen], "972501234567", text)?.message,
        "מה המצב?",
        text,
      );
    }
    assertEquals(
      matchTenantClaudeRoute([carmen], "972501234567", "כרמנית אחת"),
      null,
    );
    assertEquals(
      matchTenantClaudeRoute([route], "972501234567", "קרמן מה המצב"),
      null,
    );
  },
);

Deno.test(
  "routesOnLine keeps the line's own routes, then any-line ones",
  () => {
    const anyLine = { ...route, id: "any" };
    const zumi = {
      ...route,
      id: "zumi",
      link: { integration_id: "052", user_id: "u1" },
    };
    const carmen = {
      ...route,
      id: "carmen",
      link: { integration_id: "076", user_id: "u1" },
    };
    const all = [anyLine, zumi, carmen];
    assertEquals(
      routesOnLine(all, "052").map((r) => r.id),
      ["zumi", "any"],
    );
    assertEquals(routesOnLine([zumi, { ...route, link: null }], "076"), []);
  },
);

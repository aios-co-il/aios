import { assertEquals } from "jsr:@std/assert@1";
import { captureRunInstruction } from "./capture-run-instruction.ts";
import type { RunState } from "./state.ts";

/** The instruction a WhatsApp message saves, and the tables written for it. */
async function captured(message: string) {
  const tables: Array<string> = [];
  /** Accepts a write. */
  function write() {
    return Promise.resolve({ data: null, error: null });
  }

  const supabase = {
    from: (table: string) => {
      tables.push(table);
      return { upsert: write, insert: write };
    },
  };
  const run = {
    command_text: message,
    resolvedTenantId: "t1",
    callerUserId: "u1",
    agent_id: "a1",
    input: { surface: "whatsapp" },
    supabase,
  } as unknown as RunState;

  await captureRunInstruction(run);
  return { instruction: run.instructionCaptured, tables };
}

Deno.test("captureRunInstruction", async (t) => {
  for (const message of [
    "תני לי תזכורת לעוד חמש דקות לצאת מהבית",
    "תזכרי אותי עוד דקה ללכת לישון",
    "תקבעי לי תזכורות לשלוש פגישות מחר",
  ]) {
    await t.step(`saves no standing rule from "${message}"`, async () => {
      assertEquals(await captured(message), { instruction: null, tables: [] });
    });
  }

  for (const message of [
    "תזכרי שאני מעדיף תשובות קצרות",
    "מעכשיו אל תשלחי לי תזכורת בשבת",
    "תמיד לענות בעברית",
  ]) {
    await t.step(`saves "${message}"`, async () => {
      const { instruction, tables } = await captured(message);
      assertEquals(instruction, message);
      assertEquals(tables[0], "ai_memory");
    });
  }
});

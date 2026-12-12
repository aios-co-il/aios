import { assertEquals } from "jsr:@std/assert@1";
import {
  shareTableAdAccountLinks,
  supabaseShareAdAccountReads,
} from "./share-ad-account-links.ts";
import {
  linksCase,
  recordingClient,
} from "./share-ad-account-links.char.test-fixture.ts";

/** Pinned on develop's old share-ad-account-links.ts. */
const DIGEST =
  "331f666679713deea0e9d4a2d1414d8adc0d1ad05ac3f2a21cf55d3090f4f361";

Deno.test("share links read and link the same for 3000 seeds", async () => {
  const outputs: Array<string> = [];
  const original = console.error;
  try {
    for (let seed = 1; seed <= 3000; seed++) {
      const c = linksCase(seed);
      const log: Array<unknown> = [];
      console.error = (...args: Array<unknown>) => log.push(["log", args]);
      const reads = supabaseShareAdAccountReads(recordingClient(c, log));
      const links = await shareTableAdAccountLinks(c.table, reads);
      outputs.push(JSON.stringify({ links, log }));
    }
  } finally {
    console.error = original;
  }
  const bytes = new TextEncoder().encode(outputs.join("\n"));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const hex = [...new Uint8Array(hash)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  assertEquals(hex, DIGEST);
});

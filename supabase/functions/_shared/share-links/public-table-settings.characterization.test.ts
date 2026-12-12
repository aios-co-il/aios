import { assertEquals } from "jsr:@std/assert@1";
import {
  isPlainObject,
  PUBLIC_TABLE_SETTINGS_KEYS,
  toPublicTableSettings,
} from "./public-table-settings.ts";
import { settingsCase } from "./public-table-settings.test-fixture.ts";

/** Pinned on develop's old public-table-settings.ts. */
const DIGEST =
  "d1f21d45a4139e33fb4fbe45cc98fb85a293f539b2264fbbde8161b17b8b56ed";

Deno.test(
  "toPublicTableSettings keeps the same settings for 5000 seeds",
  async () => {
    const outputs: Array<string> = [JSON.stringify(PUBLIC_TABLE_SETTINGS_KEYS)];
    for (let seed = 1; seed <= 5000; seed++) {
      const stored = settingsCase(seed);
      outputs.push(
        JSON.stringify([isPlainObject(stored), toPublicTableSettings(stored)]),
      );
    }
    const bytes = new TextEncoder().encode(outputs.join("\n"));
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    const hex = [...new Uint8Array(hash)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    assertEquals(hex, DIGEST);
  },
);

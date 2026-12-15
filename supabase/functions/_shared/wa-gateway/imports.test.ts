import { assertEquals } from "jsr:@std/assert@1";

const FUNCTIONS_ROOT = new URL("../../", import.meta.url);

async function* sources(dir: URL): AsyncGenerator<URL> {
  for await (const entry of Deno.readDir(dir)) {
    const child = new URL(entry.name + (entry.isDirectory ? "/" : ""), dir);
    if (entry.isDirectory) {
      yield* sources(child);
    } else if (/\.ts$/.test(entry.name) && !entry.name.endsWith(".test.ts")) {
      yield child;
    }
  }
}

// Deno CI runs --no-check, so a missing import only fails when the line runs.
Deno.test("every file that calls lineGatewayUrl has it in scope", async () => {
  const missing: Array<string> = [];
  for await (const file of sources(FUNCTIONS_ROOT)) {
    const text = await Deno.readTextFile(file);
    const calls = /\blineGatewayUrl\(/.test(text);
    const declared =
      /\bfunction lineGatewayUrl\b/.test(text) ||
      /import\s*\{[^}]*\blineGatewayUrl\b[^}]*\}\s*from/.test(text);
    if (calls && !declared) {
      missing.push(file.pathname.split("/functions/")[1]);
    }
  }
  assertEquals(missing, []);
});

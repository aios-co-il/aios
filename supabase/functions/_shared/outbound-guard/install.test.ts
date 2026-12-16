import { assertEquals } from "jsr:@std/assert";

import { PRODUCTION_PROJECT_REF } from "./production-project.ts";

const supabaseDir = new URL("../../../", import.meta.url);
const guardImport = 'import "../_shared/outbound-guard/install.ts";';
const functionImport = 'import "./index.ts";';

Deno.test("outbound guard entrypoints", async (t) => {
  const config = await Deno.readTextFile(new URL("config.toml", supabaseDir));

  await t.step("Production ref matches supabase/config.toml", () => {
    const projectId = config.match(/^project_id\s*=\s*"([^"]+)"/m)?.[1];

    assertEquals(PRODUCTION_PROJECT_REF, projectId);
  });

  await t.step(
    "every declared function deploys through entry.ts, guard first",
    async () => {
      const unguarded: Array<string> = [];

      for (const [name, entrypoint] of declaredEntrypoints(config)) {
        if (entrypoint !== `./functions/${name}/entry.ts`) {
          unguarded.push(name);
          continue;
        }
        const entry = await Deno.readTextFile(
          new URL(`functions/${name}/entry.ts`, supabaseDir),
        );
        if (!guardsFunction(entry)) {
          unguarded.push(name);
        }
      }

      assertEquals(unguarded, []);
    },
  );

  await t.step(
    "every function folder is declared, so releases deploy it",
    async () => {
      const declared = new Set(
        declaredEntrypoints(config).map(([name]) => name),
      );
      const undeclared: Array<string> = [];

      for await (const entry of Deno.readDir(
        new URL("functions/", supabaseDir),
      )) {
        if (
          entry.isDirectory &&
          !entry.name.startsWith("_") &&
          !declared.has(entry.name)
        ) {
          undeclared.push(entry.name);
        }
      }

      assertEquals(undeclared.sort(), []);
    },
  );
});

/** Each `[functions.<name>]` section with its `entrypoint`; only declared functions deploy. */
function declaredEntrypoints(
  config: string,
): Array<[string, string | undefined]> {
  return [
    ...config.matchAll(/^\[functions\.([^\]]+)\]\n((?:(?!\[)[^\n]*\n?)*)/gm),
  ].map((match) => [
    match[1],
    match[2].match(/^entrypoint\s*=\s*"([^"]+)"/m)?.[1],
  ]);
}

/** Whether the entry imports the guard first and then the function, which ES modules evaluate in order. */
function guardsFunction(entry: string): boolean {
  const imports = entry.match(/^import\b.*$/gm) ?? [];

  return (
    imports.length === 2 &&
    imports[0] === guardImport &&
    imports[1] === functionImport
  );
}

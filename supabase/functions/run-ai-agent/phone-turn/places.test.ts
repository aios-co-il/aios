import { assert, assertEquals } from "jsr:@std/assert@1";
import { ALL_TOOLS } from "../tool-catalog.ts";
import { ELSEWHERE } from "./places.ts";
import { PHONE_TOOLS } from "./request.ts";

const APP = new URL(
  "../../../../mobile/carmen-android/app/src/main/java/co/il/aios/carmen/",
  import.meta.url,
);
/** Tools of a live call that don't act on the phone: the brain answers them, or the voice itself. */
const NOT_PHONE = ["ask_carmen", "send_whatsapp", "save_pronunciation"];

/** The tools the app defines (`tool(NAME, …)`), by the value of each name's constant. */
async function appTools(): Promise<Array<string>> {
  const found = new Set<string>();
  for await (const file of Deno.readDir(APP)) {
    const source = await Deno.readTextFile(new URL(file.name, APP));
    for (const [, name] of source.matchAll(/\btool\(\s*([A-Z][A-Z_]+),/g)) {
      const value = source.match(
        new RegExp(`const val ${name} = "([a-z_]+)"`),
      )?.[1];
      assert(value, `${file.name}: no constant ${name}`);
      found.add(value);
    }
  }
  return [...found].filter((name) => !NOT_PHONE.includes(name));
}

Deno.test(
  "a phone tool works in a call, in typed chat and from elsewhere",
  async () => {
    const inApp = (await appTools()).sort();
    assertEquals([...PHONE_TOOLS].sort(), inApp, "PHONE_TOOLS in request.ts");
    assertEquals(
      Object.keys(ELSEWHERE).sort(),
      inApp,
      "ELSEWHERE in places.ts",
    );
  },
);

Deno.test("the tool named for elsewhere is in the shared catalog", () => {
  const catalog: Array<string> = ALL_TOOLS.map((tool) => tool.name);
  for (const [name, place] of Object.entries(ELSEWHERE)) {
    if ("tool" in place) {
      assert(catalog.includes(place.tool), `${name}: ${place.tool}`);
    }
  }
});

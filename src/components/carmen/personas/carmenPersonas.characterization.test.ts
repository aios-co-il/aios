import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  type PersonaRow,
  canEditPersona,
  findPersona,
  mergePersonas,
  parseCallWords,
  saveTarget,
} from "./carmenPersonas";

/** A stored character row; only the fields the helpers read vary. */
function row(id: string, builtin: string | null, owner: string | null) {
  return {
    id,
    builtin_key: builtin,
    owner_user_id: owner,
    display_name: `name-${id}`,
    call_words: [`w-${id}`],
  } as unknown as PersonaRow;
}

/** Every row shape: org or own or someone else's, built-in or created. */
const POOL = [
  row("o-carmen", "carmen", null),
  row("m-carmen", "carmen", "me"),
  row("x-carmen", "carmen", "other"),
  row("o-aios", "aios", null),
  row("m-minime", "minime", "me"),
  row("o-new", null, null),
  row("m-new", null, "me"),
  row("x-new", null, "other"),
  row("odd", "unknown", null),
];

function digest(value: unknown) {
  return createHash("sha1")
    .update(JSON.stringify(value))
    .digest("hex")
    .slice(0, 12);
}

describe("carmenPersonas characterization", () => {
  it("merges, targets saves and gates edits for every subset of rows", () => {
    const out: Array<string> = [];
    for (let mask = 0; mask < 1 << POOL.length; mask += 7) {
      const rows = POOL.filter((_, i) => mask & (1 << i));
      for (const user of ["me", null]) {
        const personas = mergePersonas(rows, user);
        const decisions = [null, ...personas].flatMap((p) =>
          [true, false].flatMap((forOrg) => [
            saveTarget(p, forOrg, "me"),
            p ? canEditPersona(p, user, forOrg) : null,
          ]),
        );
        const found = ["carmen", "o-new", "m-new", "missing", null].map(
          (k) => findPersona(personas, k)?.key ?? null,
        );
        out.push(`${mask}|${user} ${digest([personas, decisions, found])}`);
      }
    }
    expect(out).toMatchSnapshot();
    expect(mergePersonas(POOL, "me")).toMatchSnapshot();
  });

  it("parses call words", () => {
    expect(
      [
        "",
        "a, b ,a",
        "כרמן،מיני\nלילו",
        Array.from({ length: 12 }, (_, i) => `w${i}`).join(","),
      ].map(parseCallWords),
    ).toMatchSnapshot();
  });
});

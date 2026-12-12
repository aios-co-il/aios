import { createHash } from "node:crypto";
import { beforeEach, expect, test, vi } from "vitest";
import * as concepts from "./copyConcepts";
import type { CopyConcept } from "./copyConcepts";

let uuid = 0;
beforeEach(() => {
  uuid = 0;
  vi.spyOn(crypto, "randomUUID").mockImplementation(
    () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}`,
  );
});

const FIELDS = ["", "  a  ", "וריאציה 2 שורה", "3 lines", "x"];

/** A deterministic concept built from a seed. */
function concept(seed: number): CopyConcept {
  const f = (k: number) => FIELDS[(seed * 7 + k * 3) % FIELDS.length];
  return {
    id: seed % 4 === 0 ? "" : `c${seed % 5}`,
    name: seed % 6 === 0 ? "" : `Name ${seed % 3}`,
    bigIdea: f(1),
    visualLanguage: f(2),
    hook: f(3),
    copyAngle: f(4),
    whyItWorks: f(5),
    reference: f(6),
    copyId: f(7),
    copyKey: seed % 5 === 0 ? "" : f(8),
    approved: seed % 3 === 0,
    approvedAt: seed % 2 === 0 ? null : "2026-12-01",
  };
}

const LISTS = Array.from({ length: 12 }, (_, n) =>
  Array.from({ length: n % 5 }, (_, i) => concept(n * 5 + i)),
);

const CARMEN = [
  "",
  "no markers here",
  "---CONCEPTS---\n### 1 | Door\nרעיון: locked\nויזואל: dark\nהוק: hand\nקופי: וריאציה 3 here\nלמה: tension\nרפרנס: none",
  'intro\n---CONCEPTS---\n```json\n[{"name":"J","bigIdea":"b"}]\n```',
  '{"concepts":[{"name":"A"},{"bigIdea":"only"}]}',
  "1. First\nidea: one\n2) Second\nhook: two\nwhy: three\n3 - שם: Third",
  "# A\nbig idea: x\n# B\nscene: y\n# C\n# D\nname: z\n# E\nref: r\n# F\nidea: q",
  "{broken json\n### X\nvisual: v",
];

/** Hash a value so the snapshot stays short but exact. */
function digest(value: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(value ?? null))
    .digest("hex")
    .slice(0, 16);
}

test("copyConcepts exports behave the same over an input grid", () => {
  const out: Record<string, string> = {};
  LISTS.forEach((list, n) => {
    out[`approved ${n}`] = digest(concepts.approvedCopyConcepts(list));
    out[`forCopy ${n}`] = digest(concepts.formatApprovedConceptsForCopy(list));
    out[`forCreative ${n}`] = digest(
      concepts.formatCopyConceptsForCreative(list),
    );
    out[`append ${n}`] = digest(
      concepts.appendCopyConcepts(list, LISTS[(n + 3) % LISTS.length]),
    );
    for (const id of [undefined, null, "", "c1", "c3", "missing"]) {
      out[`find ${n} ${id}`] = digest(concepts.findCopyConcept(list, id));
      out[`image ${n} ${id}`] = digest(
        concepts.formatCopyConceptsForImagePrompt(
          list,
          id === undefined ? undefined : { primaryId: id ?? undefined },
        ),
      );
    }
    for (let i = 0; i < 4; i++) {
      out[`pick ${n} ${i}`] = digest(
        concepts.pickConceptForBatchIndex(list, i, i % 2 ? ["c1", ""] : []),
      );
    }
    const payloads: Array<Record<string, unknown> | null> = [
      null,
      { copy_concepts: list },
      { copy_concepts: [...list, 1, null, [], { name: " " }] },
      { approved_concepts: list, visual_prompt: "  vp  " },
      { visual_prompt: 3 },
    ];
    payloads.forEach((p, k) => {
      out[`parse ${n} ${k}`] = digest(concepts.parseCopyConceptsFromPayload(p));
      out[`resolve ${n} ${k}`] = digest(
        concepts.resolveVisualPrompt(p, n % 2 ? list : undefined, {
          primaryId: n % 3 ? undefined : "c1",
        }),
      );
    });
  });
  CARMEN.forEach((s, k) => {
    out[`carmen ${k}`] = digest(concepts.parseConceptsFromCarmen(s));
    out[`doc ${k}`] = digest(concepts.extractConceptsDocument(s));
    out[`isApproved ${k}`] = String(concepts.isApprovedConceptPrompt(s));
  });
  for (const input of [
    {},
    { title: " " },
    { brief: "b" },
    { copyText: "", variationCount: 2 },
    { variationCount: 0 },
  ]) {
    out[`gate ${JSON.stringify(input)}`] = digest(
      concepts.copyConceptsGenerateGate(input),
    );
  }
  out.hint = digest(concepts.CONCEPTS_OUTPUT_HINT);
  out.exports = Object.keys(concepts).sort().join(",");
  expect(out).toMatchSnapshot();
});

import { assertMatch, assertNotMatch } from "jsr:@std/assert@1";
import { buildPulseCategoryDigestLines } from "./category-digest.ts";

Deno.test("a paused campaign counts as off, not as healthy", () => {
  const text = buildPulseCategoryDigestLines([
    {
      client_name: "לקוח מושהה",
      campaign_breakdown: [
        { goal: "leads", status: "healthy", delivery_status: "paused" },
        { goal: "leads", status: "healthy", delivery_status: "active" },
      ],
    },
  ]).join("\n");
  assertMatch(text, /לידים: 🔴 0 · 🟡 0 · 🟢 1 · ⚪ 1 \(2 קמפיינים\)/);
});

Deno.test("running campaigns show no off count", () => {
  const text = buildPulseCategoryDigestLines([
    {
      client_name: "לקוח פעיל",
      campaign_breakdown: [{ goal: "leads", status: "healthy" }],
    },
  ]).join("\n");
  assertMatch(text, /לידים: 🔴 0 · 🟡 0 · 🟢 1 \(קמפיין אחד\)/);
  assertNotMatch(text, /⚪/);
});

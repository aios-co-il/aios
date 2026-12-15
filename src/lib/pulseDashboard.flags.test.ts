import { expect, test } from "vitest";

import { inferPulseStatusFromFlags } from "./pulseDashboard.ts";

test("ROAS below 1 is critical in the old and the Hebrew-first wording (aios#1734)", () => {
  expect(inferPulseStatusFromFlags(["ROAS נמוך מ-1"])).toBe("critical");
  expect(inferPulseStatusFromFlags(["החזר על ההוצאה (ROAS) נמוך מ-1"])).toBe(
    "critical",
  );
  expect(inferPulseStatusFromFlags(["החזר על ההוצאה (ROAS) נמוך"])).toBe(
    "warning",
  );
});

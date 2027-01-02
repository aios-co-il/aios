import { assertEquals } from "jsr:@std/assert@1";
import { agencyAllowsSend, parseAgencyQuiet } from "./agency-quiet.ts";

Deno.test("parseAgencyQuiet keeps ids and valid stamps only", () => {
  assertEquals(
    parseAgencyQuiet({
      quiet_agency_ids: ["felix", "felix", 7, ""],
      agency_since: { a1: "2026-12-11T08:00:00Z", a2: "soon", a3: 5 },
    }),
    {
      quiet_agency_ids: ["felix"],
      agency_since: { a1: "2026-12-11T08:00:00Z" },
    },
  );
  assertEquals(parseAgencyQuiet({}), {
    quiet_agency_ids: [],
    agency_since: {},
  });
});

Deno.test(
  "a quiet agency never sends; a released one only newer events",
  () => {
    const quiet = parseAgencyQuiet({
      quiet_agency_ids: ["felix"],
      agency_since: { david: "2026-12-11T08:00:00Z" },
    });
    assertEquals(
      agencyAllowsSend(quiet, "felix", "2026-12-12T08:00:00Z"),
      false,
    );
    assertEquals(
      agencyAllowsSend(quiet, "david", "2026-12-11T07:59:00Z"),
      false,
    );
    assertEquals(
      agencyAllowsSend(quiet, "david", "2026-12-11T08:00:00Z"),
      true,
    );
    assertEquals(
      agencyAllowsSend(quiet, "other", "2020-01-01T00:00:00Z"),
      true,
    );
    assertEquals(agencyAllowsSend(quiet, null, "2020-01-01T00:00:00Z"), true);
  },
);

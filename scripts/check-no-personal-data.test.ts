import { describe, expect, it } from "vitest";

import { findPersonalData } from "./check-no-personal-data.ts";

const files: Record<string, string> = {
  "supabase/migrations/1_fix.sql":
    "UPDATE leads SET x = 1\nWHERE phone = '+972547000000';",
  "supabase/migrations/2_ok.sql": "SELECT 1;",
  "src/lib/phone.ts": "const sample = '0541234567';",
};

describe("findPersonalData", () => {
  it("flags data exports and phones in migrations only", () => {
    expect(
      findPersonalData(
        ["leads.csv", "docs/a.XLSX", ...Object.keys(files)],
        (path) => files[path],
      ),
    ).toEqual([
      "leads.csv: data exports stay out of the repository",
      "docs/a.XLSX: data exports stay out of the repository",
      "supabase/migrations/1_fix.sql:2: phone number in a migration",
    ]);
  });

  it("ignores uuids and timestamps", () => {
    expect(
      findPersonalData(
        ["supabase/migrations/3.sql"],
        () =>
          "id = '0032200b-7aca-442a-a9f7-c685ab944604' AND v = 20261022170000",
      ),
    ).toEqual([]);
  });
});

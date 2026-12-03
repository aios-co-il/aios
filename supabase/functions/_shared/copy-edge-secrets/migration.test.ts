import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import {
  assertMigrationTarget,
  isPlatformManagedSecret,
  selectMigrationSecrets,
} from "./migration.ts";

Deno.test("copies every secret except the platform-managed ones", () => {
  assertEquals(
    selectMigrationSecrets([
      "OPENAI_API_KEY",
      "META_APP_SECRET",
      "SUPABASE_SERVICE_ROLE_KEY",
      "SUPABASE_URL",
      " MANUS_API_KEY ",
      "OPENAI_API_KEY",
      "",
    ]),
    ["MANUS_API_KEY", "META_APP_SECRET", "OPENAI_API_KEY"],
  );
});

Deno.test("platform-managed secrets are the SUPABASE_ ones", () => {
  assertEquals(isPlatformManagedSecret("SUPABASE_DB_URL"), true);
  assertEquals(isPlatformManagedSecret("PUBLIC_API_URL"), false);
});

Deno.test("target must be another project in the same organization", () => {
  const source = { ref: "zvoijyneresvkadpprel", organizationId: "org1" };
  assertMigrationTarget(source, {
    ref: "nzuaubfalileuihehlso",
    organizationId: "org1",
  });
  assertThrows(
    () =>
      assertMigrationTarget(source, {
        ref: source.ref,
        organizationId: "org1",
      }),
    Error,
    "source project",
  );
  assertThrows(
    () =>
      assertMigrationTarget(source, {
        ref: "nzuaubfalileuihehlso",
        organizationId: "org2",
      }),
    Error,
    "another organization",
  );
});

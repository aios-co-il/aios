import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import {
  guardDb,
  OTHER_TENANT,
  TENANT,
} from "../../_shared/client-send/fake-guard-db.ts";
import { executeTool } from "./execute.ts";
import { financeRefusal, type FinanceCaller } from "./finance-access.ts";

const USER = "22222222-2222-4222-8222-222222222222";
const PHONE = "972545612156";

/** A user_permissions row of USER. */
function permission(module: string, tenant = TENANT, canAccess = true) {
  return {
    user_id: USER,
    tenant_id: tenant,
    module,
    can_access: canAccess,
  };
}

/** The error of a finance call by this caller, or null when it may run. */
async function refusalOf(
  caller: Partial<FinanceCaller>,
  input: {
    permissions?: Array<Record<string, unknown>>;
    failing?: Array<string>;
    tool?: string;
  } = {},
) {
  const { db } = guardDb({
    tables: { user_permissions: input.permissions ?? [] },
    failing: input.failing,
  });
  const refusal = await financeRefusal(
    db,
    input.tool ?? "get_accounting_overview",
    {
      tenantId: TENANT,
      userId: USER,
      callerPhone: PHONE,
      surface: "whatsapp",
      ...caller,
    },
  );
  return refusal?.error ?? null;
}

describe("financeRefusal", () => {
  it("refuses staff without a finance permission, also in the app", async () => {
    for (const callerRole of ["team_manager", "campaigner", "agency_owner"]) {
      assertEquals(await refusalOf({ callerRole }), "finance_forbidden");
    }
    assertEquals(
      await refusalOf({
        callerRole: "campaigner",
        callerPhone: null,
        surface: "internal_chat",
      }),
      "finance_forbidden",
    );
  });

  it("lets the org's owner and a super admin through", async () => {
    assertEquals(await refusalOf({ callerRole: "owner" }), null);
    assertEquals(await refusalOf({ callerRole: "super_admin" }), null);
  });

  it("lets a member with either finance module through", async () => {
    for (const module of ["finance", "finance_view"]) {
      assertEquals(
        await refusalOf(
          { callerRole: "team_manager" },
          { permissions: [permission(module)] },
        ),
        null,
      );
    }
  });

  it("ignores a permission that is off, of another org or of another module", async () => {
    assertEquals(
      await refusalOf(
        { callerRole: "team_manager" },
        {
          permissions: [
            permission("finance", TENANT, false),
            permission("finance", OTHER_TENANT),
            permission("clients"),
          ],
        },
      ),
      "finance_forbidden",
    );
  });

  it("refuses an unidentified WhatsApp sender and a failed permission read", async () => {
    assertEquals(
      await refusalOf({ userId: null, callerRole: null }),
      "finance_forbidden",
    );
    assertEquals(
      await refusalOf(
        { callerRole: "team_manager" },
        {
          permissions: [permission("finance")],
          failing: ["user_permissions"],
        },
      ),
      "finance_forbidden",
    );
  });

  it("leaves other tools and runs no person started alone", async () => {
    assertEquals(
      await refusalOf({ callerRole: "campaigner" }, { tool: "list_clients" }),
      null,
    );
    assertEquals(
      await refusalOf({ userId: null, callerPhone: null, surface: null }),
      null,
    );
  });
});

describe("executeTool", () => {
  it("answers a team manager's finance question with the refusal", async () => {
    const { db } = guardDb({ tables: { finance: [] } });
    const result = await executeTool({
      name: "get_finance_summary",
      args: { month: "2026-12" },
      supabase: db,
      tenantId: TENANT,
      userId: USER,
      callerRole: "team_manager",
      callerPhone: PHONE,
      surface: "whatsapp",
    });
    assertEquals((result as { error?: string }).error, "finance_forbidden");
  });
});

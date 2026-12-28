import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing@1/bdd";
import { loadPersona } from "../persona-runtime.ts";
import { db } from "../persona-runtime.test-fixture.ts";
import { BUILTIN_PERSONAS } from "../personas.ts";
import { linePersonaSource, type PersonaLine } from "./line-persona.ts";

/** A client whose line is named `name` (null: no line row). */
function named(name: string | null) {
  return db({
    tenant_integrations: {
      data: name === null ? null : { display_name: name },
      error: null,
    },
  });
}

/** A primary line of organization t1, with `fields` over it. */
function line(fields: Partial<PersonaLine>): PersonaLine {
  return {
    tenantId: "t1",
    integrationId: "line-1",
    role: "primary",
    ownerId: null,
    ...fields,
  };
}

describe("linePersonaSource", () => {
  it("speaks as זומי on a line named זומי, also a personal one", async () => {
    for (const role of ["primary", "secondary"] as const) {
      assertEquals(
        await linePersonaSource(
          named("זומי"),
          line({ role, ownerId: "owner-1" }),
        ),
        { kind: "line", key: "zumi" },
      );
    }
  });

  it("keeps the organization's choice on a main line with another name", async () => {
    assertEquals(await linePersonaSource(named("לישקה"), line({})), {
      kind: "organization",
    });
  });

  it("keeps the owner's pick on a personal line with another name", async () => {
    assertEquals(
      await linePersonaSource(
        named(null),
        line({ role: "secondary", ownerId: "owner-1" }),
      ),
      { kind: "user", userId: "owner-1" },
    );
  });

  it("is nobody's on a line Carmen does not answer, even named זומי", async () => {
    assertEquals(
      await linePersonaSource(named("זומי"), line({ role: "none" })),
      null,
    );
  });

  it("the line source loads the built-in זומי", async () => {
    assertEquals(
      await loadPersona(db({}), "t1", { kind: "line", key: "zumi" }),
      BUILTIN_PERSONAS.zumi,
    );
  });
});

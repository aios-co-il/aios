import { assertEquals } from "jsr:@std/assert@1";
import { renderTemplate } from "../../_shared/broadcast/template/template-vars.ts";
import { recipientVars } from "./recipient-vars.ts";

const recipient = {
  contact_name: "Dana",
  email: null,
  phone: "050",
  entity_type: "lead",
};

Deno.test(
  "legacy stored values render as text in HTML instead of throwing",
  () => {
    const vars = recipientVars({
      ...recipient,
      vars: { amount: 3, missing: null, active: true },
    });
    assertEquals(
      renderTemplate("{{amount}}/{{missing}}/{{active}}", vars, { html: true }),
      "3//true",
    );
  },
);

Deno.test(
  "valid string snapshots keep their values and arrays stay excluded",
  () => {
    assertEquals(
      recipientVars({ ...recipient, vars: { contact_name: "Saved" } })
        .contact_name,
      "Saved",
    );
    assertEquals(
      recipientVars({ ...recipient, vars: ["ignored"] })["0"],
      undefined,
    );
  },
);

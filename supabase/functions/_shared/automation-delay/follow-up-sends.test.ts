import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import { followUpSends, type FollowUpStep } from "./follow-up-sends.ts";

function step(
  id: string,
  parent: string | null,
  action: string | null,
  configuration: FollowUpStep["configuration"] = {},
): FollowUpStep {
  return {
    id,
    parent_step_id: parent,
    step_type: action ? "action" : "delay",
    action_type: action,
    configuration,
  };
}

/** The ids held after the delay "d" when it leads straight to one step. */
function heldAfterDelay(
  action: string,
  configuration: FollowUpStep["configuration"],
) {
  const steps = [step("d", null, null), step("s", "d", action, configuration)];
  return followUpSends(steps, "d").map((one) => one.id);
}

describe("followUpSends", () => {
  it("finds the sends up to the next delay, on every branch", () => {
    const steps = [
      step("before", null, "send_whatsapp"),
      step("d1", "before", null),
      step("update", "d1", "update_status"),
      step("a", "update", "send_template_to_contact"),
      step("b", "update", "send_greenapi_message"),
      step("d2", "a", null),
      step("later", "d2", "send_template_to_contact"),
    ];

    assertEquals(
      followUpSends(steps, "d1").map((one) => one.id),
      ["a", "b"],
    );
    assertEquals(
      followUpSends(steps, "d2").map((one) => one.id),
      ["later"],
    );
  });

  const FIXED: Array<[string, FollowUpStep["configuration"]]> = [
    ["email", { email_recipients: [{ type: "email_manual", email: "a@b.c" }] }],
    ["send_greenapi_message", { recipients: [{ type: "group_manual" }] }],
    [
      "send_greenapi_message",
      { phone_mode: "manual", manual_phone: "0500000001" },
    ],
    [
      "send_manus_message",
      { send_to_type: "manual_group", manual_group_id: "1@g.us" },
    ],
    [
      "send_meta_whatsapp_message",
      { phone_mode: "manual", manual_phone: "0500000001" },
    ],
  ];
  for (const [action, configuration] of FIXED) {
    it(`passes ${action} to ${JSON.stringify(configuration)}`, () => {
      assertEquals(heldAfterDelay(action, configuration), []);
    });
  }

  const CONTACT: Array<[string, FollowUpStep["configuration"]]> = [
    ["email", { email_recipients: [{ type: "email_field", field: "email" }] }],
    [
      "send_greenapi_message",
      { recipients: [{ type: "phone_manual" }, { type: "phone_field" }] },
    ],
    // The mode falls back to the contact's phone when no number was typed.
    ["send_greenapi_message", { phone_mode: "manual" }],
    ["send_greenapi_message", {}],
    // These senders ignore a list left over from another step type.
    [
      "send_template_to_contact",
      { recipients: [{ type: "phone_manual", phone: "0500000001" }] },
    ],
    [
      "send_meta_whatsapp_message",
      { recipients: [{ type: "phone_manual", phone: "0500000001" }] },
    ],
  ];
  for (const [action, configuration] of CONTACT) {
    it(`holds ${action} to ${JSON.stringify(configuration)}`, () => {
      assertEquals(heldAfterDelay(action, configuration), ["s"]);
    });
  }
});

import { assertEquals } from "jsr:@std/assert@1";
import { leadCreationTools, leadMutationTools } from "./lead-tool-schemas.ts";

Deno.test(
  "lead schemas preserve the complete develop tool contract",
  async () => {
    const tools = [...leadCreationTools, ...leadMutationTools];
    assertEquals(
      tools.map((tool) => tool.name),
      [
        "create_lead",
        "list_leads",
        "list_lead_statuses",
        "update_lead_status",
        "add_lead_update",
        "update_lead",
        "delete_lead",
      ],
    );
    // Golden digest of the original schemas at develop 2fe5ef954, including text,
    // property order, required fields, and optional-field omission; recaptured when
    // list_leads took response_status, include_not_relevant and follow_up, then with_recording,
    // and when list_lead_statuses came and update_lead_status took response_status.
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(tools)),
    );
    const hex = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    assertEquals(
      hex,
      "bdfe065d4f8ee516eaed526279051b50477376a2a0c18d98cc8bc533abf1a7c8",
    );
  },
);

Deno.test(
  "list_leads advertises the original unrestricted pipeline status filter",
  () => {
    const tool = leadCreationTools.find((tool) => tool.name === "list_leads");
    assertEquals(tool?.parameters.properties.status?.type, "string");
    assertEquals(
      Object.hasOwn(tool?.parameters.properties.status ?? {}, "enum"),
      false,
    );
  },
);

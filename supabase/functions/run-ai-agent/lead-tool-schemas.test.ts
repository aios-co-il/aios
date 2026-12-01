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
        "update_lead_status",
        "add_lead_update",
        "update_lead",
        "delete_lead",
      ],
    );
    // Golden digest of the original schemas at develop 2fe5ef954, including text,
    // property order, required fields, and optional-field omission. AIO-95 adds the
    // generated onboarding enum to the list status choices.
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(tools)),
    );
    const hex = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    assertEquals(
      hex,
      "90c1962d36485245d3880fdc22a4692fe0ed5db9d4517215a27e07cb314ca7fc",
    );
  },
);

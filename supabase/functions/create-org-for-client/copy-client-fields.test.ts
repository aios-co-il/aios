import { assertEquals } from "jsr:@std/assert";
import { pickClientFieldsForChildTenant } from "./copy-client-fields.ts";

Deno.test(
  "pickClientFieldsForChildTenant strips agency-internal client columns",
  () => {
    const picked = pickClientFieldsForChildTenant({
      id: "agency-client",
      tenant_id: "agency-tenant",
      agency_id: "agency",
      notes: "internal only",
      responsible_campaigner_id: "camp-1",
      mood_status: "happy",
      health_score: 80,
      whatsapp_group_id: "gid",
      attachments: [{ x: 1 }],
      folder_links: [{ url: "x" }],
      name: "Acme",
      email: "owner@acme.com",
      website: "https://acme.com",
    });

    assertEquals(picked.name, "Acme");
    assertEquals(picked.email, "owner@acme.com");
    assertEquals(picked.website, "https://acme.com");
    assertEquals("notes" in picked, false);
    assertEquals("responsible_campaigner_id" in picked, false);
    assertEquals("mood_status" in picked, false);
    assertEquals("whatsapp_group_id" in picked, false);
    assertEquals("attachments" in picked, false);
  },
);

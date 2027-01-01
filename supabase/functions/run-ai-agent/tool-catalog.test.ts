import { assertEquals } from "jsr:@std/assert@1";
import { ALL_TOOLS } from "./tool-catalog.ts";
import { WORKSHOP_TOOLS } from "../_shared/workshop-tools.ts";
import { leadCreationTools, leadMutationTools } from "./lead-tool-schemas.ts";
import { seoTools } from "./tool-schemas/seo.ts";
import { seoActionTools } from "./tool-schemas/seo-actions.ts";
import { siteTools } from "./tool-schemas/site.ts";

Deno.test(
  "catalog preserves every schema and its develop ordering",
  async () => {
    assertEquals(ALL_TOOLS.length, 289);
    // Captured from the original develop catalog before extraction (2fe5ef954), then recaptured
    // when the landing page kind added its two tools and its kind to workshop_start_project
    // (AIO-607), then workshop_import_landing_page, when workshop_import_file let a direct
    // brain put its files on the board, when the five read-only SEO tools joined before the
    // workshop tail, when the five approval-gated SEO actions followed them, when
    // create_agent_task said its repeating schedules are read in Israel time, and when
    // list_updates said it returns the names of the files attached to each entry, when
    // contact_project joined before the SEO tools (aios#1624), and when the thirteen site tools
    // (docs/site-cms-plan.md §3.7) joined after the SEO actions, and when the pulse tools took
    // campaigner_name for one campaigner's pulse, and when list_leads hid not-relevant leads,
    // get_whatsapp_media_link joined after save_media_from_chat and list_supplier_invoices
    // after list_invoice_uploads, and when send_message learned the group and phone
    // contact types, and when get_client_card_gaps followed the pulse-target tools, and when
    // the three report-schedule tools followed the messaging tools, and when
    // preview_report_picture followed them, and when list_tasks and search_tasks
    // added the task_status enum to status (aios#1584), and when update_client
    // gained start_date and end_date with null-clearing descriptions, and when the pulse
    // tools named a client with no running campaign inactive, and when
    // create_meeting_summary_link followed the report-schedule tools, and when
    // transcribe_recording followed it, and when change_carmen_voice followed get_carmen_skins,
    // and when send_whatsapp_via_gateway learned to send files, and when cancel_agent_task
    // followed list_my_agent_tasks, and when transcribe_recording took keep, and when
    // send_whatsapp_list followed send_whatsapp_via_gateway, and when list_leads took
    // with_recording, and when list_lead_statuses came before update_lead_status, and when
    // find_spotify_episode followed transcribe_recording, and when connect_spotify and
    // spotify_player followed it, and when send_message learned to send files, and when
    // connect_spotify took reconnect and spotify_player said to run it first, and when
    // find_spotify_music followed find_spotify_episode, and when create_whatsapp_instance
    // and get_whatsapp_qr_link moved to the AIOS gateway, and when the phone ring tools
    // (ring_phone_reminder and the three after it) followed spotify_player, and when
    // create_client took open_anyway, and when get_navigation_link followed them, and when
    // create_signature_document and run_on_phone followed it, and when create_client took
    // request_assignment.
    // Includes descriptions, parameters, required fields, and object-key ordering.
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(ALL_TOOLS)),
    );
    const hex = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    assertEquals(
      hex,
      "8afe4690bd465a77cee4598040bb28e5f981f81d44d0f8c67d676712eace4cec",
    );
  },
);

Deno.test("catalog retains lead slots and the workshop tail", () => {
  assertEquals(ALL_TOOLS.slice(0, leadCreationTools.length), leadCreationTools);
  const leadIndex = ALL_TOOLS.findIndex((tool) => tool.name === "update_lead");
  assertEquals(ALL_TOOLS[leadIndex - 1].name, "set_campaign_table_active");
  assertEquals(ALL_TOOLS.slice(leadIndex, leadIndex + 2), leadMutationTools);
  assertEquals(ALL_TOOLS[leadIndex + 2].name, "update_task");
  assertEquals(ALL_TOOLS.slice(-WORKSHOP_TOOLS.length), WORKSHOP_TOOLS);
  const siteEnd = ALL_TOOLS.length - WORKSHOP_TOOLS.length;
  assertEquals(ALL_TOOLS.slice(siteEnd - siteTools.length, siteEnd), siteTools);
  const seoEnd = siteEnd - siteTools.length;
  const seo = [...seoTools, ...seoActionTools];
  assertEquals(ALL_TOOLS.slice(seoEnd - seo.length, seoEnd), seo);
});

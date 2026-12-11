import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  LEAD_IMPORT_HEADER_MAP,
  LEAD_SOURCE_LABELS,
  LEAD_SOURCE_SELECT_OPTIONS,
  autoDetectLeadImportField,
  classifyLeadImportStatus,
  findLeadStatus,
  leadArrivalSourceChanged,
  leadCreatedAtWasBumped,
  leadFirstSourceDisplay,
  leadOriginTagNames,
  leadSourceDisplay,
  leadSourceFieldLabel,
  leadSourceSelectOptions,
  looksLikePipelineStatusLabel,
  looksLikeResponseStatusLabel,
  resolveResponseStatusKey,
  responseStatusSelectValue,
  unmatchedResponseStatusValue,
} from "./leadFields";

const SOURCES = [
  null,
  "",
  "paid_ads",
  "facebook",
  "FB",
  "f b",
  "website",
  "Facebook Ads",
  "google",
  "phone",
  "אחר",
  "other",
  "Custom Source",
  "whatsapp",
];
const STATUS_TEXTS = [
  null,
  "",
  "none",
  "אין מענה",
  "אין מענה 3",
  "no answer 4",
  "מכחיש",
  "לא רלוונטי",
  "בעבודה",
  "נקבעה פגישה",
  "הצעת מחיר",
  "משא ומתן",
  "יצרנו קשר",
  "פולואפ",
  "נסגר",
  "חדש",
  "new",
  "Hot Lead",
  "hot_lead",
  "תפוס",
  "כפול",
];
const STATUS_ROWS = [
  [],
  [
    { status_key: "no_answer_1", label: "אין מענה 1" },
    { status_key: "hot_lead", label: "Hot Lead" },
  ],
  [
    { status_key: "no_answer_x", label: "ללא מענה" },
    { status_key: "not_relevant", label: "לא רלוונטי" },
  ],
];
const DATES = [
  null,
  "2026-01-01T00:00:00Z",
  "2026-01-01T00:00:00.500Z",
  "2026-02-01T00:00:00Z",
];
const HEADERS = [
  "שם",
  "﻿טלפון",
  " Email ",
  "סטטוס",
  "status",
  "מקור",
  "campaign",
  "unknown column",
  "follow up date",
];
const SAMPLES = [[], ["אין מענה", "מכחיש"], ["נקבעה פגישה", "אין מענה"], ["x"]];

describe("leadFields characterization", () => {
  it("keeps every source, status and header result", () => {
    const out: Array<unknown> = [
      LEAD_SOURCE_LABELS,
      LEAD_SOURCE_SELECT_OPTIONS,
      LEAD_IMPORT_HEADER_MAP,
    ];
    for (const source of SOURCES) {
      for (const first of SOURCES) {
        const lead = {
          source,
          first_source: first,
          campaign_name: source ? `${source} campaign` : first,
        };
        out.push([
          leadSourceDisplay(lead),
          leadSourceSelectOptions(source),
          leadOriginTagNames(lead),
          leadArrivalSourceChanged(lead),
          leadSourceFieldLabel(lead),
          leadFirstSourceDisplay(lead),
        ]);
      }
    }
    for (const created of DATES) {
      for (const firstCreated of DATES) {
        out.push(
          leadCreatedAtWasBumped({
            created_at: created,
            first_created_at: firstCreated,
          }),
        );
      }
    }
    for (const text of STATUS_TEXTS) {
      out.push([
        looksLikePipelineStatusLabel(text),
        looksLikeResponseStatusLabel(text),
      ]);
      for (const rows of STATUS_ROWS) {
        out.push([
          classifyLeadImportStatus(text, rows),
          resolveResponseStatusKey(text, rows),
          findLeadStatus(text, rows),
          responseStatusSelectValue(text, rows),
          unmatchedResponseStatusValue(text, rows),
        ]);
      }
    }
    for (const header of HEADERS) {
      for (const samples of SAMPLES) {
        out.push(autoDetectLeadImportField(header, samples));
      }
    }

    expect(out).toHaveLength(3 + 196 + 16 + 21 * 4 + 36);
    expect(
      createHash("sha256").update(JSON.stringify(out)).digest("hex"),
    ).toMatchSnapshot();
  });
});

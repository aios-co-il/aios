/**
 * Characterization of the mailing action selects: seeded templates, lists and
 * WhatsApp connections are rendered through each select, every option is
 * picked, and the markup and onChange calls fold into one digest. Pinned on
 * the single-file MailingActionSelects before it was split.
 */
import "./mailingSelectStub.test-fixture";
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  MailingEntitySelect,
  MailingListSelect,
  MailingTemplateSelect,
  MailingWhatsAppSelect,
} from "../MailingActionSelects";

const DIGEST =
  "46dfdd65eed8b0aea3dcac9fc5f295d9073a3c83a1c84d0a4983422e6ad94add";

function rng(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

function some<T>(r: () => number, items: ReadonlyArray<T>): Array<T> {
  return items.filter(() => r() < 0.5);
}

const TEMPLATES = [
  { id: "t1", name: "ברוכים הבאים", channel: "email" },
  { id: "t2", name: "תזכורת", channel: "whatsapp" },
  { id: "t3", name: "מבצע", channel: "sms" },
];
const LISTS = [
  { id: "l1", name: "לקוחות", member_count: 12, kind: "static" },
  { id: "l2", name: "לידים", member_count: 0, kind: "dynamic" },
  { id: "l3", name: "גוגל", member_count: 5, kind: "synced" },
];
const WA = [
  { id: "w1", display_name: "קו ראשי", integration_type: "green_api" },
  { id: "w2", display_name: "", integration_type: "manus_wa" },
  { id: "w3", display_name: null, integration_type: "green_api" },
];

function ui(r: () => number, onChange: (v: string) => void) {
  const value = pick(r, ["", "auto", "t1", "l2", "w3", "lead"]);
  switch (Math.floor(r() * 4)) {
    case 0:
      return (
        <MailingTemplateSelect
          templates={some(r, TEMPLATES) as never}
          value={value}
          onChange={onChange}
        />
      );
    case 1:
      return (
        <MailingListSelect
          lists={some(r, LISTS) as never}
          listOnlyStatic={r() < 0.5}
          value={value}
          onChange={onChange}
        />
      );
    case 2:
      return <MailingEntitySelect value={value} onChange={onChange} />;
    default:
      return (
        <MailingWhatsAppSelect
          integrations={some(r, WA) as never}
          value={value}
          onChange={onChange}
        />
      );
  }
}

describe("MailingActionSelects", () => {
  it("keeps its markup and picks", () => {
    const lines: Array<string> = [];
    for (let seed = 0; seed < 300; seed++) {
      const onChange = vi.fn();
      const { container } = render(ui(rng(seed), onChange));
      const markup = container.innerHTML;
      container
        .querySelectorAll("button[data-item]")
        .forEach((b) => fireEvent.click(b));
      lines.push(JSON.stringify({ markup, calls: onChange.mock.calls }));
      cleanup();
    }
    const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
    expect(digest).toBe(DIGEST);
  });
});

/**
 * Characterization of the Google brand icons: each icon rendered at its
 * default and two other sizes, the markup folded into one digest. Pinned on
 * the single-file googleBrandIcons.tsx before it was split.
 */
import { createHash } from "node:crypto";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GmailIcon,
  GoogleCalendarIcon,
  GoogleFormsIcon,
  GoogleSheetsIcon,
} from "./googleBrandIcons";

const DIGEST =
  "02642a39d719c939e8ada888832900f68d0b5f6c85c0c466bb267b3ff5727d87";

afterEach(() => {
  vi.useRealTimers();
});

describe("Google brand icons", () => {
  it("keep their markup", () => {
    // The calendar icon shows today's day of the month.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T10:00:00Z"));
    const lines: Array<string> = [];
    for (const Icon of [
      GmailIcon,
      GoogleSheetsIcon,
      GoogleCalendarIcon,
      GoogleFormsIcon,
    ]) {
      for (const size of [undefined, 14, 32]) {
        const { container, unmount } = render(<Icon size={size} />);
        lines.push(`${Icon.name} ${size} ${container.innerHTML}`);
        unmount();
      }
    }
    const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
    expect(digest).toBe(DIGEST);
  });
});

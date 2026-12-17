import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { edgeFunctionsForSharedChanges } from "./edge-function-shared-dependents.ts";
import { functionSlugForFile } from "./edge-function-import-graph.ts";

describe("edge-function-shared-dependents", () => {
  it("maps a function file to its slug", () => {
    const functionsDir = join(process.cwd(), "supabase/functions");
    const path = join(functionsDir, "meeting-bot-reconcile/index.ts");
    expect(functionSlugForFile(path, functionsDir)).toBe(
      "meeting-bot-reconcile",
    );
  });

  it("lists meeting-bot functions for bot-name shared changes on this repo", () => {
    const slugs = edgeFunctionsForSharedChanges([
      "supabase/functions/_shared/meeting-bot/bot-name.ts",
    ]);
    expect(slugs).toContain("dispatch-meeting-bot");
    expect(slugs).toContain("meeting-bot-reconcile");
  });

  it("lists lead webhook functions for lead-pipeline-stage shared changes", () => {
    const slugs = edgeFunctionsForSharedChanges([
      "supabase/functions/_shared/lead-pipeline-stage.ts",
    ]);
    expect(slugs).toContain("facebook-lead-webhook");
    expect(slugs).toContain("webhook-lead-intake");
    expect(slugs).toContain("webhook-maskyoo-intake");
  });

  it("lists lead webhook functions for unarchive-lead shared changes", () => {
    const slugs = edgeFunctionsForSharedChanges([
      "supabase/functions/_shared/unarchive-lead.ts",
    ]);
    expect(slugs).toContain("facebook-lead-webhook");
    expect(slugs).toContain("webhook-lead-intake");
  });

  it("lists carmen-health-probe for wa-gateway line-gateway-url shared changes", () => {
    const slugs = edgeFunctionsForSharedChanges([
      "supabase/functions/_shared/wa-gateway/line-gateway-url.ts",
    ]);
    expect(slugs).toContain("carmen-health-probe");
    expect(slugs).toContain("send-manus-wa-message");
  });
});

/**
 * Characterization test for StepConfigPanel, generated on the single-file
 * panel before it was split. Seeded nodes of every step and action type are
 * rendered with the child configs stubbed; every field is edited and every
 * button clicked, and the markup, onUpdate/onClose calls, clipboard copies and
 * DB calls are hashed into one digest.
 */
import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  pinRandomBytes,
  runSeed,
} from "./step-config/panel/panelRun.test-fixture";

const DIGEST =
  "999f57fc093249b4dadfab3a6d38f4727368a87961019dd472035f95299d4630";
const SEEDS = 3000;
const { load } = vi.hoisted(() => ({
  load: () => import("./step-config/panel/panelModules.test-fixture"),
}));

vi.mock("@/hooks/useCurrentTenant", async () => (await load()).tenantModule);
vi.mock("@/lib/copyToClipboard", async () => (await load()).clipboardModule);
vi.mock(
  "@/integrations/supabase/client",
  async () => (await load()).supabaseModule,
);
vi.mock("@/components/ui/select", async () => (await load()).selectModule);
vi.mock("@/components/ui/sheet", async () => (await load()).sheetModule);
vi.mock("./TriggerTestPanel", async () =>
  (await load()).stubs(["TriggerTestPanel"]),
);
vi.mock("./nodeIcons", async () => (await load()).stubs(["NodeIconDisplay"]));
vi.mock("./DelayStepConfig", async () =>
  (await load()).stubs(["DelayStepConfig"]),
);
vi.mock("./EmailActionConfig", async () =>
  (await load()).stubs(["EmailActionConfig"]),
);
vi.mock("./SendSignatureActionConfig", async () =>
  (await load()).stubs([], "SendSignatureActionConfig"),
);
vi.mock("./MailingActionConfig", async () =>
  (await load()).stubs([], "MailingActionConfig"),
);
vi.mock("./LeadActionConfig", async () =>
  (await load()).stubs([], "LeadActionConfig"),
);
vi.mock("./StatusFilterTriggerConfig", async () =>
  (await load()).stubs([], "StatusFilterTriggerConfig"),
);
vi.mock("./status-stage/StatusStageSelect", async () =>
  (await load()).stubs(["StatusStageSelect"]),
);
vi.mock("./StatusTriggersOption", async () =>
  (await load()).stubs(["StatusTriggersOption"]),
);
vi.mock("./step-config/create-task/CreateTaskActionConfig", async () =>
  (await load()).stubs(["CreateTaskActionConfig"]),
);
vi.mock("./step-config/manychat/ManyChatWhatsAppActionConfig", async () =>
  (await load()).stubs(["ManyChatWhatsAppActionConfig"]),
);
vi.mock("./step-config/meta-whatsapp/MetaWhatsAppActionConfig", async () =>
  (await load()).stubs(["MetaWhatsAppActionConfig"]),
);
vi.mock("./step-config/green-api/GreenAPIActionConfig", async () =>
  (await load()).stubs(["GreenAPIActionConfig"]),
);
vi.mock("./step-config/agent-step/AgentStepConfig", async () =>
  (await load()).stubs(["AgentStepConfig"]),
);
vi.mock("./step-config/whatsapp-trigger/WhatsAppTriggerConfig", async () =>
  (await load()).stubs(["WhatsAppTriggerConfig"]),
);
vi.mock("./step-config/lead-source/LeadSourceConfig", async () =>
  (await load()).stubs(["LeadSourceConfig"]),
);
vi.mock("./step-config/carmen-session/CarmenSessionConfig", async () =>
  (await load()).stubs(["CarmenSessionConfig"]),
);

let restoreRandomBytes: (() => void) | undefined;

beforeAll(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://api.example");
  vi.stubEnv("VITE_GITHUB_REPO", "org/repo");
  restoreRandomBytes = pinRandomBytes();
});

afterAll(() => {
  restoreRandomBytes?.();
  vi.unstubAllEnvs();
});

describe("StepConfigPanel characterization", () => {
  it("keeps markup, updates, copies and DB calls for every seeded node", async () => {
    const lines: Array<string> = [];
    for (let seed = 0; seed < SEEDS; seed++) {
      await runSeed(seed, lines);
    }
    const masked = lines.join("\n").replace(/:r[0-9a-z]+:/g, ":r:");
    const digest = createHash("sha256").update(masked).digest("hex");
    expect(digest).toBe(DIGEST);
  }, 300_000);
});

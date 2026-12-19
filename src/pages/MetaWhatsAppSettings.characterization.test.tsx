import { createHash } from "node:crypto";
import { cleanup, render, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { scrubSupabaseFunctionHosts } from "@/test/scrubSupabaseHosts";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import MetaWhatsAppSettings from "./MetaWhatsAppSettings";
import {
  be,
  fakeFrom,
  fakeInvoke,
  fakeLoadSdk,
  resetBe,
} from "./MetaWhatsAppSettings/settings.test-fixture";
import {
  type Flow,
  SHELL_FLOWS,
  busy,
  settle,
  stableHtml,
  trace,
} from "./MetaWhatsAppSettings/settingsFlows.test-fixture";
import { LINE_FLOWS } from "./MetaWhatsAppSettings/settingsLineFlows.test-fixture";
import { MANUAL_FLOWS } from "./MetaWhatsAppSettings/settingsManualFlows.test-fixture";
import { SIGNUP_ERROR_FLOWS } from "./MetaWhatsAppSettings/settingsSignupErrorFlows.test-fixture";
import { SIGNUP_FLOWS } from "./MetaWhatsAppSettings/settingsSignupFlows.test-fixture";
import {
  ShareStub,
  Stub,
} from "./MetaWhatsAppSettings/settingsStubs.test-fixture";

const out = vi.hoisted(() => ({
  log: [] as Array<string>,
  who: { tenantId: "t-1" as string | null, userId: "u-1" as string | null },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: {
      invoke: (name: string, options: { body: Record<string, unknown> }) =>
        fakeInvoke(name, options),
    },
    from: (table: string) => fakeFrom(table),
  },
}));
vi.mock("@/pages/MetaWhatsAppSettings/facebookSdk", () => ({
  loadFacebookSdk: (appId: string, version: string) =>
    fakeLoadSdk(appId, version),
}));
vi.mock("sonner", () => {
  /** A toast kind that logs its message and options. */
  function note(kind: string) {
    return (m: string, o?: unknown) =>
      out.log.push(`${kind} ${m} ${JSON.stringify(o ?? null)}`);
  }
  return {
    toast: {
      success: note("ok"),
      error: note("err"),
      warning: note("warn"),
      info: note("info"),
    },
  };
});
vi.mock("@/lib/copyToClipboard", () => ({
  copyToClipboard: async (text: string, message: string) =>
    out.log.push(`copy ${text} ${message}`),
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: out.who.tenantId }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: out.who.userId }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => `/t/x${path}` }),
}));
vi.mock("react-router-dom", async (load) => ({
  ...(await load<typeof import("react-router-dom")>()),
  useNavigate: () => (to: string) => out.log.push(`navigate ${to}`),
}));
vi.mock("@/components/whatsapp/KapsoConnectCard", () => ({
  KapsoConnectCard: (p: Record<string, unknown>) => (
    <Stub name="kapso" props={p} />
  ),
}));
vi.mock("@/components/whatsapp/MetaWhatsAppTemplates", () => ({
  MetaWhatsAppTemplates: (p: Record<string, unknown>) => (
    <Stub name="templates" props={p} />
  ),
}));
vi.mock("@/components/whatsapp/MetaWhatsAppWarming", () => ({
  MetaWhatsAppWarming: (p: Record<string, unknown>) => (
    <Stub name="warming" props={p} />
  ),
}));
vi.mock("@/components/forms/IntegrationVisibilitySelector", () => ({
  IntegrationVisibilitySelector: (p: Record<string, unknown>) => (
    <Stub name="visibility" props={p} />
  ),
}));
vi.mock("@/components/forms/ShareIntegrationTenantsDialog", () => ({
  ShareIntegrationTenantsDialog: (p: Parameters<typeof ShareStub>[0]) =>
    ShareStub(p),
}));

const FLOWS = [
  ...SHELL_FLOWS,
  ...SIGNUP_FLOWS,
  ...SIGNUP_ERROR_FLOWS,
  ...MANUAL_FLOWS,
  ...LINE_FLOWS,
];

beforeAll(() => {
  stubRadixPointer();
  Element.prototype.scrollIntoView = function scrollIntoView(options) {
    out.log.push(`scroll ${this.id} ${JSON.stringify(options ?? null)}`);
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Runs one flow and returns the digest of its calls, toasts and DOM. */
async function digestOf(flow: Flow): Promise<string> {
  resetBe(flow.script);
  trace.html = [];
  out.log = [];
  out.who = flow.who ?? { tenantId: "t-1", userId: "u-1" };
  delete (window as { FB?: unknown }).FB;
  const confirms = [...(flow.confirms ?? [])];
  vi.spyOn(window, "confirm").mockImplementation((text) => {
    out.log.push(`confirm ${String(text)}`);
    return confirms.shift() ?? false;
  });
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  busy.now = () => queryClient.isMutating() + queryClient.isFetching() > 0;
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(async (f) => {
    out.log.push(`invalidate ${JSON.stringify(f)}`);
  });
  const user = userEvent.setup({ delay: null });
  render(
    <MemoryRouter>
      <Wrapper>
        <MetaWhatsAppSettings embedded={flow.embedded} />
      </Wrapper>
    </MemoryRouter>,
  );
  trace.html.push(stableHtml());
  await waitFor(() => expect(busy.now()).toBe(false));
  await settle();

  await flow.steps(user);
  await settle();

  const scrub = (s: string) => scrubSupabaseFunctionHosts(s);
  const state = {
    trace: trace.html,
    calls: be.calls.map(scrub),
    log: out.log.map(scrub),
  };
  return createHash("sha256").update(JSON.stringify(state)).digest("hex");
}

describe("MetaWhatsAppSettings characterization", () => {
  it("keeps the same calls, toasts and DOM for each flow", async () => {
    const digests: Array<string> = [];
    for (const flow of FLOWS) {
      digests.push(`${flow.name}: ${(await digestOf(flow)).slice(0, 16)}`);
      cleanup();
    }
    expect(digests).toMatchSnapshot();
  }, 240000);
});

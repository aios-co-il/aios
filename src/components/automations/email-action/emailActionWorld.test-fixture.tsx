/**
 * Stubs around the email step form: the sender domains answer from `world`,
 * and the recipients editor and webhook panel print their props and offer a
 * button that changes the recipients.
 */
import { vi } from "vitest";
import "../recipients/recipientsSelectStub.test-fixture";

const state = vi.hoisted(() => ({
  world: {
    loading: false,
    domains: [] as Array<unknown> | undefined,
  },
}));
export const { world } = state;

vi.mock("@/hooks/useBroadcastDomains", () => ({
  useBroadcastDomains: () => ({
    list: { data: state.world.domains, isLoading: state.world.loading },
  }),
}));
vi.mock("../email-recipients/EmailRecipientsListEditor", () => ({
  EmailRecipientsListEditor: (props: { onChange: (next: unknown) => void }) => (
    <div data-stub="recipients">
      {JSON.stringify(props)}
      <button
        type="button"
        data-recipients
        onClick={() => props.onChange([{ type: "static", value: "a@b.co" }])}
      />
    </div>
  ),
}));
vi.mock("../EmailWebhookMappingPanel", () => ({
  EmailWebhookMappingPanel: (props: object) => (
    <div data-stub="webhook">{JSON.stringify(props)}</div>
  ),
}));

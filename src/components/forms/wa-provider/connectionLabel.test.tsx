import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { WaProviderConnectionPicker } from "../WaProviderConnectionPicker";

stubRadixPointer();

describe("stored numeric WhatsApp connection labels", () => {
  it.each(["instance_name", "connection_name"])(
    "keeps the numeric %s visible in the picker",
    async (field) => {
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      render(
        withTestQuery(
          <WaProviderConnectionPicker
            integrations={[
              {
                id: "legacy",
                integration_type: "green_api",
                settings: { [field]: 12345 },
              },
            ]}
            value="legacy"
            onChange={() => {}}
          />,
        ),
      );

      await user.click(screen.getByRole("combobox"));

      expect(
        await screen.findByRole("option", { name: "12345" }),
      ).toBeVisible();
    },
  );

  it.each([
    { idInstance: 123, instance_id: "abcd5678" },
    { idInstance: false, instance_id: 123, instanceId: "abcd5678" },
    { instanceId: 123 },
  ])("ignores malformed instance IDs in the picker: %j", async (settings) => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(
      withTestQuery(
        <WaProviderConnectionPicker
          integrations={[
            {
              id: "legacy",
              integration_type: "green_api",
              settings: { ...settings, instance_name: "Primary" },
            },
          ]}
          value="legacy"
          onChange={() => {}}
        />,
      ),
    );

    await user.click(screen.getByRole("combobox"));

    expect(
      await screen.findByRole("option", {
        name: "idInstance" in settings ? "Primary (··5678)" : "Primary",
      }),
    ).toBeVisible();
  });
});

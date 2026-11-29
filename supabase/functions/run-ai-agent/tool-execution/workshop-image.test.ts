import { assertEquals } from "jsr:@std/assert@1";
import { executeWorkshopImage } from "./workshop-image.ts";
import { executorClient } from "../executors/executor-client.test-fixture.ts";

Deno.test(
  "missing remote image function falls back with unchanged caller scope",
  async () => {
    const fixture = executorClient([], 404);
    const inputs: Array<unknown> = [];
    const result = await executeWorkshopImage(
      fixture.context,
      async (input) => {
        inputs.push(input);
        return { image_url: "https://example.test/image.png" };
      },
      "a cafe",
      "9:16",
    );

    assertEquals(result, { image_url: "https://example.test/image.png" });
    assertEquals(inputs, [
      {
        name: "generate_ad_image",
        args: {
          prompt: "a cafe",
          aspect_ratio: "9:16",
          reference_urls: undefined,
          engine: undefined,
        },
        supabase: fixture.context.supabase,
        tenantId: fixture.context.tenantId,
        userId: fixture.context.userId,
        callerCampaignerId: fixture.context.callerCampaignerId,
        agentId: fixture.context.agentId,
        callerRole: fixture.context.callerRole,
        callerManagedAgencyIds: fixture.context.callerManagedAgencyIds,
        callerPhone: fixture.context.callerPhone,
        waNotify: fixture.context.waNotify,
        surface: fixture.context.surface,
        conversationId: fixture.context.conversationId,
      },
    ]);
  },
);

Deno.test(
  "malformed local image results produce the existing error response",
  async () => {
    for (const result of [
      null,
      undefined,
      {},
      { image_url: 42 },
      { image_url: true },
      { image_url: "" },
    ]) {
      const fixture = executorClient([], 404);
      assertEquals(
        await executeWorkshopImage(
          fixture.context,
          async () => result,
          "a cafe",
        ),
        {
          error: "לא התקבלה תמונה",
        },
      );
    }
    const fixture = executorClient([], 404);
    assertEquals(
      await executeWorkshopImage(
        fixture.context,
        async () => ({ error: "quota" }),
        "a cafe",
      ),
      { error: "quota" },
    );
  },
);

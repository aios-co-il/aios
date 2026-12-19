import { describe, expect, it } from "vitest";
import { readFacebookDisplaySettings } from "./settings";

describe("Facebook display settings", () => {
  it("preserves legacy numeric labels and independently rejects malformed fields", () => {
    const settings = readFacebookDisplaySettings({
      page_id: 0,
      page_name: "Page",
      pixel_id: 123,
      test_event_code: Number.POSITIVE_INFINITY,
      fb_user_name: false,
      pages: [],
      form_mappings: {
        first: null,
        second: { custom: true },
        ["__proto__"]: null,
      },
    });

    expect(settings).toMatchObject({
      page_id: "0",
      page_name: "Page",
      pixel_id: "123",
      formIds: ["first", "second", "__proto__"],
    });
    expect(settings.test_event_code).toBeUndefined();
    expect(settings.fb_user_name).toBeUndefined();
  });

  it("keeps malformed containers from becoming display settings", () => {
    for (const value of [null, [], "settings", 4]) {
      expect(readFacebookDisplaySettings(value)).toEqual({
        pages: [],
        formIds: [],
      });
    }
  });
});

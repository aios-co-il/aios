import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import { handleSiteEditor, type SiteEditorDeps } from "./handler.ts";

/** Deps whose database must not be reached: these requests stop before it. */
function noDatabase(userId: string | null): SiteEditorDeps {
  return {
    db: new Proxy(
      {},
      {
        get() {
          throw new Error("the database must not be reached");
        },
      },
    ) as SiteEditorDeps["db"],
    userIdOf: () => Promise.resolve(userId),
  };
}

const url = "https://example.invalid/site-editor";

describe("handleSiteEditor", () => {
  it("answers the CORS preflight", async () => {
    const response = await handleSiteEditor(
      new Request(url, { method: "OPTIONS" }),
      noDatabase(null),
    );

    assertEquals(response.status, 200);
  });

  it("answers only POST", async () => {
    const response = await handleSiteEditor(new Request(url), noDatabase(null));

    assertEquals(response.status, 405);
  });

  it("refuses a request without a valid user session", async () => {
    const anonymous = await handleSiteEditor(
      new Request(url, { method: "POST", body: "{}" }),
      noDatabase(null),
    );
    const badToken = await handleSiteEditor(
      new Request(url, {
        method: "POST",
        body: "{}",
        headers: { Authorization: "Bearer x" },
      }),
      noDatabase(null),
    );

    assertEquals(anonymous.status, 401);
    assertEquals(badToken.status, 401);
  });
});

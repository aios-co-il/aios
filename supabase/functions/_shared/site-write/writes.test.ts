import { assertEquals, assertInstanceOf } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import { SITE_DEFAULTS } from "../site/defaults/index.ts";
import { SiteWriteError } from "./editor.ts";
import { refusalOf, validateDocument } from "./writes.ts";

describe("validateDocument", () => {
  it("accepts every default document of its kind", () => {
    assertEquals(validateDocument("page", SITE_DEFAULTS.pages.home).ok, true);
    assertEquals(validateDocument("theme", SITE_DEFAULTS.theme).ok, true);
    assertEquals(validateDocument("chrome", SITE_DEFAULTS.chrome).ok, true);
    for (const post of Object.values(SITE_DEFAULTS.posts)) {
      assertEquals(validateDocument("post", post).ok, true);
    }
  });

  it("refuses a script link and a theme value outside its range", () => {
    const chrome = {
      ...SITE_DEFAULTS.chrome,
      login: { ...SITE_DEFAULTS.chrome.login, href: "javascript:alert(1)" },
    };

    assertEquals(validateDocument("chrome", chrome).ok, false);
    assertEquals(
      validateDocument("theme", { ...SITE_DEFAULTS.theme, radius: 9 }).ok,
      false,
    );
  });

  it("drops a key the schema does not name", () => {
    const result = validateDocument("theme", {
      ...SITE_DEFAULTS.theme,
      css: "body{}",
    });

    assertEquals(result.ok && "css" in (result.value as object), false);
  });
});

describe("refusalOf", () => {
  it("names each refusal the write RPCs raise", () => {
    assertEquals(refusalOf("site_version_conflict")?.code, "conflict");
    assertEquals(refusalOf("site_forbidden")?.code, "forbidden");
    assertEquals(refusalOf("site_document_not_found")?.code, "not_found");
    assertEquals(refusalOf("site_revision_not_found")?.code, "not_found");
    assertEquals(refusalOf("site_not_found")?.code, "not_found");
    assertInstanceOf(refusalOf("site_forbidden"), SiteWriteError);
  });

  it("leaves any other failure to the caller", () => {
    assertEquals(refusalOf("connection reset"), undefined);
  });
});

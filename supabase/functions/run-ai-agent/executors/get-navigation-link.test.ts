import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { executeGetNavigationLink } from "./get-navigation-link.ts";

/** The answer's links as [app, url] pairs, or a failure when it is an error. */
function linksOf(args: Parameters<typeof executeGetNavigationLink>[0]) {
  const result = executeGetNavigationLink(args);
  assert("links" in result, JSON.stringify(result));
  return result.links.map(({ app, url }) => [app, new URL(url)] as const);
}

Deno.test("a drive comes back for both apps, with the place intact", () => {
  const destination = "ז'בוטינסקי 7 & קומה 2, רמת גן";
  const [waze, google] = linksOf({ destination });
  assertEquals(waze[0], "Waze");
  assertEquals(waze[1].origin + waze[1].pathname, "https://waze.com/ul");
  assertEquals(waze[1].searchParams.get("q"), destination);
  assertEquals(waze[1].searchParams.get("navigate"), "yes");
  assertEquals(google[0], "גוגל מפות");
  assertEquals(google[1].searchParams.get("destination"), destination);
  assertEquals(google[1].searchParams.get("dir_action"), "navigate");
  assertEquals(waze[1].href.includes("+"), false);
});

Deno.test("only the app asked for, or the one that fits the way", () => {
  const destination = "חיפה";
  assertEquals(
    linksOf({ destination, app: "waze" }).map(([app]) => app),
    ["Waze"],
  );
  const [transit, ...others] = linksOf({ destination, mode: "transit" });
  assertEquals(others, []);
  assertEquals(transit[1].searchParams.get("travelmode"), "transit");
  assertEquals(transit[1].searchParams.get("dir_action"), null);
});

Deno.test(
  "home is a saved place in Waze and needs an address elsewhere",
  () => {
    const [waze, ...others] = linksOf({ destination: " Home " });
    assertEquals(others, []);
    assertEquals(waze[1].searchParams.get("favorite"), "home");
    const google = executeGetNavigationLink({
      destination: "home",
      app: "google_maps",
    });
    assert("error" in google);
    assertStringIncludes(google.error ?? "", "כתובת");
  },
);

Deno.test("no place, and Waze on foot, are refused", () => {
  assert("error" in executeGetNavigationLink({ destination: "  " }));
  assert(
    "error" in
      executeGetNavigationLink({
        destination: "חיפה",
        app: "waze",
        mode: "walking",
      }),
  );
});

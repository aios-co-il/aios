import { describe, expect, it } from "vitest";
import {
  findAhrefsProject,
  firstGaPropertyId,
  gaPropertiesOf,
  gaPropertyItem,
  gscSitesOf,
  pickGscSite,
} from "./seoIntegrationOptions";

describe("seo integration options", () => {
  it("reads sites and properties from settings", () => {
    expect(
      gscSitesOf({ id: "1", settings: { available_sites: [{}] } }),
    ).toHaveLength(1);
    expect(gscSitesOf(undefined)).toEqual([]);
    expect(
      gaPropertiesOf({ id: "1", settings: { properties: ["p"] } }),
    ).toEqual(["p"]);
  });

  it("matches the Ahrefs project and GSC site by domain", () => {
    const projects = [
      { project_id: "1", project_name: "A", domain: "", url: "" },
      { project_id: "2", project_name: "B", domain: "Shop.ex.com", url: "" },
    ];
    expect(findAhrefsProject(projects, "ex.com")?.project_id).toBe("2");
    const sites = [
      { siteUrl: "https://a.com/" },
      { siteUrl: "sc-domain:ex.com" },
    ];
    expect(pickGscSite(sites, "EX.com")).toBe("sc-domain:ex.com");
    expect(pickGscSite(sites, "")).toBe("https://a.com/");
    expect(pickGscSite([], "x")).toBe("");
  });

  it("derives GA property ids and labels", () => {
    expect(firstGaPropertyId([{ property_id: "9" }])).toBe("9");
    expect(firstGaPropertyId([])).toBe("");
    expect(gaPropertyItem({ id: "3", displayName: "Site" })).toEqual({
      id: "3",
      name: "Site",
    });
    expect(gaPropertyItem("7")).toEqual({ id: "7", name: "7" });
  });
});

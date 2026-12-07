import { describe, expect, it } from "vitest";
import {
  acknowledgementKey,
  unconnectedClients,
  type ClientReportTable,
} from "./unconnectedTables";

const NO_TABLE = ["אין טבלת קמפיין מחוברת"];

describe("unconnectedClients", () => {
  it("names why each client cannot be read", () => {
    const tables: Array<ClientReportTable> = [
      {
        client_id: "off",
        integration_type: "google_ads",
        campaign_active: false,
      },
      {
        client_id: "seo",
        integration_type: "google_analytics",
        campaign_active: null,
      },
      {
        client_id: "stale",
        integration_type: "google_ads",
        campaign_active: true,
      },
    ];
    const snapshots = [
      { client_id: "off", flags: NO_TABLE },
      { client_id: "seo", flags: NO_TABLE },
      { client_id: "none", flags: NO_TABLE },
      { client_id: "stale", flags: ["סנכרון ישן או חסר: Google"] },
      { client_id: "ok", flags: ["CPL עלה ב-30%"] },
    ];

    const kinds = unconnectedClients(snapshots, tables, new Set()).map(
      (client) => [client.clientId, client.kind],
    );

    expect(kinds).toEqual([
      ["off", "table_off"],
      ["seo", "analytics_only"],
      ["none", "no_table"],
      ["stale", "stale_sync"],
    ]);
  });

  it("hides a client marked fine for that kind only", () => {
    const snapshots = [{ client_id: "c1", flags: NO_TABLE }];

    const hidden = unconnectedClients(
      snapshots,
      [],
      new Set([acknowledgementKey("c1", "no_table")]),
    );
    const otherKind = unconnectedClients(
      snapshots,
      [],
      new Set([acknowledgementKey("c1", "stale_sync")]),
    );

    expect(hidden).toEqual([]);
    expect(otherKind.map((client) => client.kind)).toEqual(["no_table"]);
  });
});

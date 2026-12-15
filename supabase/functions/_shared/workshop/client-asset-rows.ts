import {
  type AssetRow,
  assetTypeFor,
  hostLabel,
  isHttpUrl,
  MAX_ASSET_TEXT,
} from "./assets.ts";
import { asRecord, str } from "./asset-values.ts";

/** The client fields a project's client assets come from. */
export interface ClientForAssets {
  id: string;
  name?: string | null;
  industry?: string | null;
  website?: string | null;
  notes?: string | null;
  services?: unknown;
  folder_links?: unknown;
  attachments?: unknown;
}

/** The client's services as one comma-separated line. */
function servicesText(services: unknown): string {
  return (Array.isArray(services) ? services : [])
    .map((entry) =>
      typeof entry === "string" ? entry : str(asRecord(entry).name),
    )
    .filter(Boolean)
    .join(", ");
}

/**
 * The assets a client brings to a project: the client's brief (notes, field, services), its website,
 * its folder links and its files. All carry source "client" so a change of client replaces them.
 */
export function clientAssetRows(
  client: ClientForAssets,
  scope: { tenantId: string; itemId: string },
  publicUrl: (path: string) => string,
): Array<AssetRow> {
  const base = {
    tenant_id: scope.tenantId,
    item_id: scope.itemId,
    source: "client" as const,
    use_as_reference: false,
  };
  const rows: Array<AssetRow> = [];
  const brief = [
    client.name && `לקוח: ${str(client.name)}`,
    client.industry && `תחום: ${str(client.industry)}`,
    servicesText(client.services) &&
      `שירותים: ${servicesText(client.services)}`,
    client.notes && `הערות על הלקוח:\n${str(client.notes, MAX_ASSET_TEXT)}`,
  ]
    .filter(Boolean)
    .join("\n");
  if (brief.replace(/^לקוח: .*\n?/, "").trim()) {
    rows.push({
      ...base,
      asset_type: "text",
      title: "בריף הלקוח",
      url: null,
      storage_path: null,
      text: brief,
      meta: { from: "client_brief", client_id: client.id },
    });
  }
  if (isHttpUrl(client.website) || str(client.website)) {
    const raw = str(client.website, 500);
    const url = isHttpUrl(raw) ? raw : `https://${raw}`;
    if (isHttpUrl(url)) {
      rows.push({
        ...base,
        asset_type: "site",
        title: `האתר של הלקוח · ${hostLabel(url)}`,
        url,
        storage_path: null,
        text: null,
        meta: { from: "client_website", client_id: client.id },
      });
    }
  }
  for (const link of Array.isArray(client.folder_links)
    ? client.folder_links
    : []) {
    const entry = asRecord(link);
    const url = str(entry.url, 500);
    if (!isHttpUrl(url)) {
      continue;
    }
    rows.push({
      ...base,
      asset_type: "link",
      title: str(entry.name, 120) || hostLabel(url),
      url,
      storage_path: null,
      text: null,
      meta: { from: "client_folder_link", client_id: client.id },
    });
  }
  for (const file of Array.isArray(client.attachments)
    ? client.attachments
    : []) {
    const entry = asRecord(file);
    const path = str(entry.path, 500);
    const name = str(entry.name, 200) || path.split("/").pop() || "קובץ";
    const type = assetTypeFor({ name, mime: str(entry.type, 80) || undefined });
    if (!path && !isHttpUrl(entry.url)) {
      continue;
    }
    rows.push({
      ...base,
      asset_type: type,
      title: name,
      url: path ? publicUrl(path) : str(entry.url, 500),
      storage_path: path || null,
      text: null,
      meta: { from: "client_file", client_id: client.id },
    });
  }
  return rows.slice(0, 40);
}

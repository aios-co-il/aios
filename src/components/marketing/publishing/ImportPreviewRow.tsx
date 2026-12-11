import { SITE_TEMPLATES } from "./siteTemplates";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatSourceMonth, normalizeClientName } from "./importCells";
import type { ImportRow } from "./types";
import type { PublishingStudioState } from "./usePublishingStudio";

/** One previewed Excel row with its editable magazine and category. */
export function ImportPreviewRow({
  studio,
  row,
  index,
}: {
  studio: PublishingStudioState;
  row: ImportRow;
  index: number;
}) {
  const { clientByName, siteByKey, sites, updatePreview } = studio;

  const destination = siteByKey.get(row.siteKey);
  const categories = destination?.categories.length
    ? destination.categories
    : (SITE_TEMPLATES.find((site) => site.site_key === row.siteKey)
        ?.categories ?? [row.category]);
  return (
    <tr key={`${row.sheetName}-${row.rowNumber}`} className="border-t">
      <td className="whitespace-nowrap p-3 font-medium">
        {formatSourceMonth(row.sourceMonth)}
      </td>
      <td className="p-3">
        <div className="font-medium">{row.customerName || "—"}</div>
        <div className="text-[10px] text-muted-foreground">
          {clientByName.has(normalizeClientName(row.customerName))
            ? "משויך ללקוח במערכת"
            : "דורש שיוך ללקוח"}
        </div>
      </td>
      <td className="max-w-xs p-3">
        <div className="font-medium">{row.primaryKeyword || "—"}</div>
        <a
          className="mt-1 block truncate text-[10px] text-blue-600 hover:underline"
          href={row.targetUrl}
          target="_blank"
          rel="noreferrer"
        >
          {row.targetUrl || "ללא קישור"}
        </a>
        {row.errors.length > 0 && (
          <div className="mt-1 text-[10px] font-medium text-red-600">
            {row.errors.join(" · ")}
          </div>
        )}
      </td>
      <td className="max-w-sm p-3">
        <div>{row.topic || "—"}</div>
        <div className="mt-1 text-[10px] text-muted-foreground">
          {row.sheetName} · שורה {row.rowNumber}
        </div>
      </td>
      <td className="p-3">
        <Select
          value={row.siteKey}
          onValueChange={(siteKey) => {
            const next = siteByKey.get(siteKey);
            updatePreview(index, {
              siteKey,
              category: next?.categories[0] ?? row.category,
            });
          }}
        >
          <SelectTrigger className="h-8 w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sites.map((site) => (
              <SelectItem key={site.site_key} value={site.site_key}>
                {site.destination_type === "pbn" ? "PBN" : "לקוח"} · {site.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </td>
      <td className="p-3">
        <Select
          value={row.category}
          onValueChange={(category) => updatePreview(index, { category })}
        >
          <SelectTrigger className="h-8 w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {categories.map((category) => (
              <SelectItem key={category} value={category}>
                {category}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </td>
    </tr>
  );
}

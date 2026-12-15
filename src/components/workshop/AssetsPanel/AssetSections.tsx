import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { AssetCard } from "../AssetCard";
import {
  MAX_USER_REFERENCES,
  groupAssets,
  referenceCount,
  type WorkshopAsset,
} from "../workshopAssets";

/** The assets by section as cards, a spinner while loading, or what to add when there are none. */
export function AssetSections({
  assets,
  loading,
  onToggleReference,
  onDelete,
}: {
  assets: Array<WorkshopAsset>;
  loading: boolean;
  onToggleReference: (asset: WorkshopAsset) => void;
  onDelete: (asset: WorkshopAsset) => void;
}) {
  const sections = groupAssets(assets);
  const referencesFull = referenceCount(assets) >= MAX_USER_REFERENCES;

  if (loading) {
    return (
      <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
    );
  }
  if (sections.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
        עוד אין נכסים. אפשר להעלות לוגו, תמונות רפרנס או בריף, ולשייך את הפרויקט
        ללקוח כדי למשוך ממנו את הבריף והאתר.
      </div>
    );
  }
  return sections.map((section) => (
    <section key={section.key} className="space-y-2">
      <h3 className="text-sm font-semibold text-muted-foreground">
        {section.label} ({section.items.length})
      </h3>
      <div
        className={cn(
          "grid gap-3",
          "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
        )}
      >
        {section.items.map((asset) => (
          <AssetCard
            key={asset.id}
            asset={asset}
            referencesFull={referencesFull}
            onToggleReference={onToggleReference}
            onDelete={onDelete}
          />
        ))}
      </div>
    </section>
  ));
}

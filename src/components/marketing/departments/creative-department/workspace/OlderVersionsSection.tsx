import { CreativeImage } from "@/components/marketing/departments/creative/CreativeImage";
import type {
  CreativeAssetRow,
  CreativeVariation,
} from "@/components/marketing/departments/creative/types";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";

/** Earlier variations and saved asset versions, collapsed by default. */
export function OlderVersionsSection({
  variations,
  assetVersions,
  selectedVariationId,
  onSelect,
}: {
  variations: Array<CreativeVariation>;
  assetVersions: Array<CreativeAssetRow>;
  selectedVariationId: string | null;
  onSelect: (variationId: string) => void;
}) {
  const older = variations.filter((v) => v.id !== selectedVariationId);
  if (older.length === 0 && assetVersions.length === 0) {
    return null;
  }
  return (
    <Collapsible defaultOpen={false}>
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-lg border bg-muted/30 px-3 py-2 text-xs font-semibold hover:bg-muted/50">
        <span>גרסאות ישנות ({older.length + assetVersions.length})</span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-60 transition-transform [[data-state=open]_&]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-2">
        {older.map((variation, index) => (
          <Card
            key={variation.id}
            className="cursor-pointer overflow-hidden p-0 hover:bg-muted/20"
            onClick={() => onSelect(variation.id)}
          >
            {variation.imageUrl && (
              <CreativeImage
                src={variation.imageUrl}
                alt={variation.name}
                className="aspect-video w-full object-cover"
              />
            )}
            <div className="p-3">
              <div className="mb-2 flex items-center justify-between">
                <Badge variant="outline">גרסה {index + 1}</Badge>
                <span className="text-[10px] text-muted-foreground">
                  {new Date(variation.createdAt).toLocaleString("he-IL")}
                </span>
              </div>
              <div className="text-xs font-semibold">{variation.name}</div>
            </div>
          </Card>
        ))}
        {assetVersions.map((asset, index) => (
          <Card key={asset.id} className="p-3">
            <div className="mb-2 flex items-center justify-between">
              <Badge variant="outline">
                שמירה {assetVersions.length - index}
              </Badge>
              <span className="text-[10px] text-muted-foreground">
                {new Date(asset.created_at).toLocaleString("he-IL")}
              </span>
            </div>
            {asset.meta?.source === "manual_edit" && (
              <div className="text-[10px] text-muted-foreground">
                עריכה ידנית
              </div>
            )}
          </Card>
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}

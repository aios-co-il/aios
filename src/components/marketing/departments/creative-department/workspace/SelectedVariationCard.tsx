import { CreativeImage } from "@/components/marketing/departments/creative/CreativeImage";
import type { CreativeVariation } from "@/components/marketing/departments/creative/types";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

/** The current variation with its image, concept and last comments. */
export function SelectedVariationCard({
  selectedVariation,
}: {
  selectedVariation: CreativeVariation;
}) {
  return (
    <Card className="overflow-hidden p-0 ring-2 ring-pink-400">
      {selectedVariation.imageUrl && (
        <CreativeImage
          src={selectedVariation.imageUrl}
          alt={selectedVariation.name}
          className="aspect-video w-full object-cover"
        />
      )}
      <div className="p-3">
        <div className="mb-2 flex items-center justify-between">
          <Badge>גרסה נוכחית</Badge>
          <span className="text-[10px] text-muted-foreground">
            {new Date(selectedVariation.createdAt).toLocaleString("he-IL")}
          </span>
        </div>
        <div className="text-xs font-semibold">{selectedVariation.name}</div>
        {selectedVariation.conceptName && (
          <div className="mt-1 text-[11px] text-emerald-700">
            {selectedVariation.conceptName}
          </div>
        )}
        {selectedVariation.comments.length > 0 && (
          <div className="mt-2 space-y-1">
            {selectedVariation.comments.slice(-3).map((comment) => (
              <div
                key={comment.id}
                className="rounded-md bg-muted/60 px-2 py-1 text-[10px] leading-relaxed"
              >
                {comment.text}
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

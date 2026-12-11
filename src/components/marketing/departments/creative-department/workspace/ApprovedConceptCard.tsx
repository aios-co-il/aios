import { copyBlockLabel } from "@/components/marketing/departments/creative/copyVariations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, WandSparkles } from "lucide-react";
import type { CopyConcept } from "@/components/marketing/copyConcepts";
import type { CopyVariationBlock } from "@/components/marketing/departments/creative/copyVariations";

/** One approved copy concept with its linked copy and a menu to generate a variation from it. */
export function ApprovedConceptCard({
  concept,
  linked,
  disabled,
  onGenerate,
}: {
  concept: CopyConcept;
  linked: CopyVariationBlock | undefined;
  disabled: boolean;
  onGenerate: (conceptId: string, liveTextLayers: boolean) => void;
}) {
  return (
    <Card className="p-3">
      <Badge className="mb-2 bg-emerald-600 hover:bg-emerald-600">
        קונספט מאושר
      </Badge>
      <div className="text-xs font-semibold">{concept.name}</div>
      {concept.bigIdea && (
        <p className="mt-1 text-xs leading-relaxed">{concept.bigIdea}</p>
      )}
      {concept.visualLanguage && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          ויזואל: {concept.visualLanguage}
        </p>
      )}
      {concept.hook && (
        <p className="mt-1 text-[11px] text-muted-foreground">
          הוק: {concept.hook}
        </p>
      )}
      {linked && (
        <p
          className="mt-1 text-[11px] text-violet-700 [unicode-bidi:plaintext]"
          dir="auto"
        >
          קופי: {copyBlockLabel(linked)}
          {linked.parts?.headline ? ` · ${linked.parts.headline}` : ""}
        </p>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="sm"
            variant="outline"
            className="mt-2 h-7 w-full gap-1 text-[11px]"
            disabled={disabled}
          >
            <WandSparkles className="h-3 w-3" />
            צור וריאציה מהקונספט
            <ChevronDown className="h-3 w-3" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-[12rem]">
          <DropdownMenuItem onClick={() => onGenerate(concept.id, false)}>
            עם טקסט (סופי)
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onGenerate(concept.id, true)}>
            בלי טקסט (שכבות)
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </Card>
  );
}

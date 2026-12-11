import type { CreativeItem } from "@/components/marketing/departments/creative/types";
import {
  getBriefText,
  getLinkedCopyText,
  getApprovedCopyConcepts,
  getConceptBrief,
} from "@/components/marketing/departments/creative/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, PenLine } from "lucide-react";
import type { ConceptCopyJob } from "@/components/marketing/departments/creative/copyVariations";
import { ApprovedConceptCard } from "./ApprovedConceptCard";

/** The project's source brief, linked copy and approved concepts, collapsed by default. */
export function BriefSourcesSection({
  selected,
  copyJobs,
  disabled,
  onGenerate,
}: {
  selected: CreativeItem | null;
  copyJobs: Array<ConceptCopyJob>;
  disabled: boolean;
  onGenerate: (conceptId: string, liveTextLayers: boolean) => void;
}) {
  if (!(
    getBriefText(selected) ||
    getLinkedCopyText(selected) ||
    getConceptBrief(selected)
  )) {
    return null;
  }
  return (
    <Collapsible defaultOpen={false}>
      <CollapsibleTrigger className="flex w-full items-center justify-between rounded-lg border bg-muted/30 px-3 py-2 text-xs font-semibold hover:bg-muted/50">
        <span>בריף, קופי וקונספטים</span>
        <ChevronDown className="h-4 w-4 shrink-0 opacity-60 transition-transform [[data-state=open]_&]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-2">
        {getBriefText(selected) && (
          <Card className="p-3">
            <Badge variant="secondary" className="mb-2">
              בריף מקור
            </Badge>
            <p className="text-xs leading-relaxed whitespace-pre-wrap">
              {getBriefText(selected)}
            </p>
          </Card>
        )}
        {getLinkedCopyText(selected) && (
          <Card className="p-3">
            <Badge variant="outline" className="mb-2 gap-1">
              <PenLine className="h-3 w-3" />
              קופי משויך
            </Badge>
            <p className="text-xs leading-relaxed whitespace-pre-wrap">
              {getLinkedCopyText(selected)}
            </p>
            {Boolean(selected?.payload?.linked_copy_title) && (
              <p className="mt-2 text-[10px] text-muted-foreground">
                מקור: {String(selected?.payload?.linked_copy_title)}
              </p>
            )}
          </Card>
        )}
        {getApprovedCopyConcepts(selected).map((concept) => (
          <ApprovedConceptCard
            key={concept.id}
            concept={concept}
            linked={
              copyJobs.find((job) => job.concept?.id === concept.id)?.copy
            }
            disabled={disabled}
            onGenerate={onGenerate}
          />
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}

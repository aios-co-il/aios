import type {
  CreativeAssetRow,
  CreativeItem,
  CreativeVariation,
} from "@/components/marketing/departments/creative/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { ConceptCopyJob } from "@/components/marketing/departments/creative/copyVariations";
import type { CreativeProjectType } from "@/components/marketing/departments/creative/types";
import { BriefSourcesSection } from "./BriefSourcesSection";
import { SelectedVariationCard } from "./SelectedVariationCard";
import { OlderVersionsSection } from "./OlderVersionsSection";
import { VariationCommentBox } from "./VariationCommentBox";

/** The versions drawer: sources, the current variation, older versions and a comment box. */
export function VersionsPanel({
  selected,
  copyJobs,
  generateDisabled,
  onGenerateFromConcept,
  selectedVariation,
  variations,
  assetVersions,
  selectedVariationId,
  onSelectVariation,
  projectType,
  canComment,
  commentDraft,
  setCommentDraft,
  addComment,
}: {
  selected: CreativeItem | null;
  copyJobs: Array<ConceptCopyJob>;
  generateDisabled: boolean;
  onGenerateFromConcept: (conceptId: string, liveTextLayers: boolean) => void;
  selectedVariation: CreativeVariation | null;
  variations: Array<CreativeVariation>;
  assetVersions: Array<CreativeAssetRow>;
  selectedVariationId: string | null;
  onSelectVariation: (variationId: string) => void;
  projectType: CreativeProjectType;
  canComment: boolean;
  commentDraft: string;
  setCommentDraft: (value: string) => void;
  addComment: () => void;
}) {
  return (
    <>
      <ScrollArea className="flex-1">
        <div className="space-y-3 p-3">
          <BriefSourcesSection
            selected={selected}
            copyJobs={copyJobs}
            disabled={generateDisabled}
            onGenerate={onGenerateFromConcept}
          />
          {selectedVariation && (
            <SelectedVariationCard selectedVariation={selectedVariation} />
          )}
          <OlderVersionsSection
            variations={variations}
            assetVersions={assetVersions}
            selectedVariationId={selectedVariationId}
            onSelect={onSelectVariation}
          />
          {selected && variations.length === 0 && projectType === "static" && (
            <div className="py-8 text-center text-xs text-muted-foreground">
              הגרסה הראשונה תופיע כאן
            </div>
          )}
        </div>
      </ScrollArea>
      {canComment && (
        <VariationCommentBox
          commentDraft={commentDraft}
          setCommentDraft={setCommentDraft}
          addComment={addComment}
        />
      )}
    </>
  );
}

import type { StoredCopyVariation } from "@/components/marketing/departments/creative/copyVariations";
import { CopyVariationCard } from "./copy-variations/CopyVariationCard";
import { CopyVariationsEmpty } from "./copy-variations/CopyVariationsEmpty";
import { CopyVariationsHeader } from "./copy-variations/CopyVariationsHeader";

interface Props {
  variations: Array<StoredCopyVariation>;
  generating?: boolean;
  generatingConceptName?: string | null;
  onToggleApprove: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

/** The copy variations written from concepts, each editable and approvable. */
export function CopyVariationsPanel({
  variations,
  generating,
  generatingConceptName,
  onToggleApprove,
  onEdit,
  onDelete,
}: Props) {
  const approvedCount = variations.filter((item) => item.approved).length;

  return (
    <div
      className="overflow-hidden rounded-2xl border bg-background shadow-sm"
      dir="rtl"
    >
      <CopyVariationsHeader approvedCount={approvedCount} />
      {variations.length === 0 ? (
        <CopyVariationsEmpty
          generating={generating}
          generatingConceptName={generatingConceptName}
        />
      ) : (
        <div className="grid gap-3 p-4 md:grid-cols-3">
          {variations.map((item) => (
            <CopyVariationCard
              key={item.id}
              item={item}
              onToggleApprove={onToggleApprove}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}

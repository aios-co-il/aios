import { Button } from "@/components/ui/button";
import {
  type SignatureFieldType,
  SIGNATURE_FIELD_OPTIONS,
} from "../signatureFieldTypes";
import { SignaturePageThumbnails } from "../SignaturePageThumbnails";

export interface RecipientInfo {
  index: number;
  name: string;
  color: string;
}

/** The side panel: field types to place, the signer they belong to, and the page thumbnails. */
export function FieldPalette(props: {
  selectedType: SignatureFieldType | null;
  onToggleType: (type: SignatureFieldType) => void;
  recipients: Array<RecipientInfo>;
  selectedRecipient: number;
  onSelectRecipient: (index: number) => void;
  thumbnails: {
    fileUrl: string;
    currentPage: number;
    onPageChange: (page: number) => void;
    fieldCountsByPage: Record<number, number>;
  } | null;
}) {
  const { selectedType, recipients, selectedRecipient, thumbnails } = props;
  return (
    <aside className="w-36 sm:w-52 shrink-0 sticky top-2 self-start max-h-[calc(100dvh-8rem)] overflow-y-auto overscroll-contain space-y-3 z-20">
      <div className="rounded-xl border bg-background/95 shadow-md backdrop-blur-sm p-3 space-y-2">
        <p className="text-xs font-medium text-muted-foreground">שדות להצבה</p>
        <div className="flex flex-col gap-1.5">
          {SIGNATURE_FIELD_OPTIONS.map((opt) => (
            <Button
              key={opt.type}
              type="button"
              size="sm"
              variant={selectedType === opt.type ? "default" : "outline"}
              className="justify-start w-full"
              onClick={() => props.onToggleType(opt.type)}
            >
              {opt.label}
            </Button>
          ))}
        </div>

        {recipients.length > 1 && (
          <div className="pt-2 border-t space-y-1.5">
            <p className="text-xs text-muted-foreground">שייך לחותם</p>
            {recipients.map((r) => (
              <Button
                key={r.index}
                type="button"
                size="sm"
                variant={selectedRecipient === r.index ? "default" : "outline"}
                className="justify-start w-full"
                onClick={() => props.onSelectRecipient(r.index)}
              >
                <span
                  className="w-2 h-2 rounded-full ml-1 shrink-0"
                  style={{ backgroundColor: r.color }}
                />
                <span className="truncate">{r.name}</span>
              </Button>
            ))}
          </div>
        )}
      </div>

      {thumbnails && (
        <div className="rounded-xl border bg-muted/30 p-2 shadow-sm">
          <SignaturePageThumbnails {...thumbnails} />
        </div>
      )}
    </aside>
  );
}

import {
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/formatDateTime";
import { InvoiceStatusBadge } from "./InvoiceStatusBadge";
import type { InvoiceUpload } from "./types";

/** Open-file button, status, upload time and delete button of an invoice card. */
export function InvoiceCardHeader({
  invoice,
  onOpenFile,
  onRemove,
}: {
  invoice: InvoiceUpload;
  onOpenFile: () => void;
  onRemove: () => void;
}) {
  const isImage = (invoice.mime_type || "").startsWith("image/");

  return (
    <div className="flex items-start justify-between mb-3">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onOpenFile}>
          {isImage ? (
            <ImageIcon className="h-4 w-4 ml-1" />
          ) : (
            <FileText className="h-4 w-4 ml-1" />
          )}
          פתח קובץ
          <ExternalLink className="h-3 w-3 mr-1" />
        </Button>
        <InvoiceStatusBadge status={invoice.status} />
        <span className="text-xs text-muted-foreground">
          הועלה {formatDateTime(invoice.created_at)}
        </span>
      </div>
      <Button variant="ghost" size="sm" onClick={onRemove}>
        <Trash2 className="h-4 w-4 text-destructive" />
      </Button>
    </div>
  );
}

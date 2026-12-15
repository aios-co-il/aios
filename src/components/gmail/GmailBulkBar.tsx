import { Ban, FileText, Loader2, Tag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryMenu } from "./CategoryMenu";
import type { GmailCategory } from "./gmailTypes";

/** Actions on the checked messages: file, block senders, process invoices, delete. */
export function GmailBulkBar({
  count,
  categories,
  onAssignCategory,
  onBlock,
  onProcessInvoices,
  onDelete,
  deleting,
}: {
  count: number;
  categories: Array<GmailCategory>;
  onAssignCategory: (categoryId: string) => void;
  onBlock: () => void;
  onProcessInvoices: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  return (
    <div className="flex items-center gap-2 bg-primary/10 rounded-md px-3 py-2 border border-primary/20">
      <span className="text-sm font-medium">{count} נבחרו</span>
      <div className="flex gap-1 ms-auto">
        <CategoryMenu
          categories={categories}
          onPick={onAssignCategory}
          trigger={
            <Button variant="outline" size="sm" className="h-8 gap-1">
              <Tag className="h-3.5 w-3.5" />
              קטגוריה
            </Button>
          }
        />
        <Button
          variant="outline"
          size="sm"
          className="h-8 gap-1"
          onClick={onBlock}
        >
          <Ban className="h-3.5 w-3.5" />
          חסום
        </Button>
        <Button
          variant="secondary"
          size="sm"
          className="h-8 gap-1"
          onClick={onProcessInvoices}
        >
          <FileText className="h-3.5 w-3.5" />
          עבד חשבוניות
        </Button>
        <Button
          variant="destructive"
          size="sm"
          className="h-8 gap-1"
          onClick={onDelete}
          disabled={deleting}
        >
          {deleting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" />
          )}
          מחק
        </Button>
      </div>
    </div>
  );
}

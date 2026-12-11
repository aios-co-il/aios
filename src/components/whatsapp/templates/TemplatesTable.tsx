import { Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TemplateRow } from "./TemplateRow";
import { friendlyError } from "./templatesApi";
import type { MetaTemplate } from "./templateTypes";

type Props = {
  loading: boolean;
  failed: boolean;
  error: unknown;
  list?: {
    templates: Array<MetaTemplate>;
    canManage: boolean;
    truncated: boolean;
  };
  deleting: boolean;
  onSend: (template: MetaTemplate) => void;
  onDelete: (template: MetaTemplate) => void;
};

/** The template list, or its loading, error or empty state. */
export function TemplatesTable({
  loading,
  failed,
  error,
  list,
  deleting,
  onSend,
  onDelete,
}: Props) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        טוען תבניות מ־Meta...
      </div>
    );
  }
  if (failed) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {friendlyError(error)}. ודאו שהחיבור כולל את ההרשאה
          `whatsapp_business_management`.
        </AlertDescription>
      </Alert>
    );
  }
  if (list?.templates.length === 0) {
    return (
      <div className="rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
        עדיין אין תבניות בחשבון WhatsApp הזה.
      </div>
    );
  }
  return (
    <>
      {list?.truncated && (
        <Alert className="mb-3">
          <AlertDescription>
            מוצגות 2,000 התבניות הראשונות. מחקו תבניות ישנות כדי להציג נוספות.
          </AlertDescription>
        </Alert>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>שם</TableHead>
            <TableHead>סטטוס</TableHead>
            <TableHead>קטגוריה</TableHead>
            <TableHead>שפה</TableHead>
            <TableHead className="w-[150px]">פעולות</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {list?.templates.map((template) => (
            <TemplateRow
              key={template.id}
              template={template}
              canManage={list.canManage}
              deleting={deleting}
              onSend={onSend}
              onDelete={onDelete}
            />
          ))}
        </TableBody>
      </Table>
    </>
  );
}

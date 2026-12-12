import { Send, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { supportsDirectSend, templateHeaderLabel } from "./templateRules";
import type { MetaTemplate } from "./templateTypes";

const statusConfig: Record<string, { label: string; className: string }> = {
  APPROVED: {
    label: "מאושרת",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
  },
  PENDING: {
    label: "ממתינה לאישור",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-700",
  },
  REJECTED: {
    label: "נדחתה",
    className: "border-red-500/30 bg-red-500/10 text-red-700",
  },
  PAUSED: {
    label: "מושהית",
    className: "border-orange-500/30 bg-orange-500/10 text-orange-700",
  },
  DISABLED: {
    label: "מושבתת",
    className: "border-slate-500/30 bg-slate-500/10 text-slate-700",
  },
};

type Props = {
  template: MetaTemplate;
  canManage: boolean;
  deleting: boolean;
  onSend: (template: MetaTemplate) => void;
  onDelete: (template: MetaTemplate) => void;
};

/** One template: name, header, status, category, language and its actions. */
export function TemplateRow({
  template,
  canManage,
  deleting,
  onSend,
  onDelete,
}: Props) {
  const status = statusConfig[template.status] ?? {
    label: template.status,
    className: "",
  };
  const canSendTemplate =
    template.status === "APPROVED" && supportsDirectSend(template);

  return (
    <TableRow>
      <TableCell>
        <div className="font-mono text-xs" dir="ltr">
          {template.name}
        </div>
        {templateHeaderLabel(template) && (
          <div className="mt-1 text-xs text-muted-foreground">
            {templateHeaderLabel(template)}
          </div>
        )}
        {template.rejected_reason && (
          <div className="mt-1 max-w-xs text-xs text-destructive">
            {template.rejected_reason}
          </div>
        )}
      </TableCell>
      <TableCell>
        <Badge variant="outline" className={status.className}>
          {status.label}
        </Badge>
      </TableCell>
      <TableCell>
        {template.category === "UTILITY" ? "שירות" : "שיווק"}
      </TableCell>
      <TableCell>{template.language}</TableCell>
      <TableCell>
        <div className="flex gap-1">
          <Button
            variant="outline"
            size="sm"
            disabled={!canSendTemplate}
            title={sendBlockedReason(template)}
            onClick={() => onSend(template)}
          >
            <Send className="ml-1 h-3.5 w-3.5" />
            שלח
          </Button>
          {canManage && (
            <Button
              variant="ghost"
              size="icon"
              disabled={deleting}
              onClick={() => {
                if (confirm(`למחוק את התבנית "${template.name}" מ־Meta?`)) {
                  onDelete(template);
                }
              }}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

/** Why the send button is off, shown as its tooltip. */
function sendBlockedReason(template: MetaTemplate) {
  if (template.status !== "APPROVED") {
    return "ניתן לשלוח רק תבנית מאושרת";
  }
  if (!supportsDirectSend(template)) {
    return "התבנית כוללת header עם משתנה, כפתורים לא נתמכים, או מדיה דינמית — שליחה מהירה אינה זמינה";
  }
  return undefined;
}

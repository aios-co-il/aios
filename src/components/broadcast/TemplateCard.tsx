import type { MessageTemplate } from "@/hooks/useMessageTemplates";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Copy, Pencil, Trash2 } from "lucide-react";

type TemplateCardProps = {
  template: MessageTemplate;
  onEdit: (template: MessageTemplate) => void;
  onDuplicate: (template: MessageTemplate) => void;
  onArchive: (templateId: string) => void;
};

/** One saved template in the templates grid, with edit, duplicate and archive. */
export function TemplateCard({
  template,
  onEdit,
  onDuplicate,
  onArchive,
}: TemplateCardProps) {
  return (
    <Card
      className="cursor-pointer hover:border-primary"
      onClick={() => onEdit(template)}
    >
      <CardContent className="space-y-2 p-4">
        <div className="font-medium">{template.name}</div>
        <p className="line-clamp-2 text-sm text-muted-foreground">
          {template.channel === "email"
            ? template.subject || "ללא נושא"
            : template.body_text || "—"}
        </p>
        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="ghost"
            size="icon"
            aria-label="עריכה"
            onClick={() => onEdit(template)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="שכפול"
            onClick={() => onDuplicate(template)}
          >
            <Copy className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="העברה לארכיון"
            onClick={() => {
              if (confirm("להעביר את הטמפלייט לארכיון?")) {
                onArchive(template.id);
              }
            }}
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

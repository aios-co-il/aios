import { Badge } from "@/components/ui/badge";
import { DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { MemoryItem } from "@/hooks/useAgentMemory";
import { format, formatDistanceToNow } from "date-fns";
import { he } from "date-fns/locale";
import { MemoryAudience } from "./MemoryAudience";

/** One memory in full, with who may be told it. */
export function ItemDetail({ item }: { item: MemoryItem }) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>{item.title}</DialogTitle>
      </DialogHeader>
      <div className="space-y-3 text-sm">
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline">{item.category}</Badge>
          {item.subcategory && (
            <Badge variant="secondary">{item.subcategory}</Badge>
          )}
          <Badge>★ {item.importance}</Badge>
          {item.ref_date && (
            <Badge variant="outline">
              {format(new Date(item.ref_date), "dd/MM/yyyy")}
            </Badge>
          )}
        </div>
        {item.summary && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">
              סיכום
            </p>
            <p className="whitespace-pre-wrap">{item.summary}</p>
          </div>
        )}
        {item.path && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">
              נתיב
            </p>
            <code className="text-xs bg-muted px-2 py-0.5 rounded">
              {item.path}
            </code>
          </div>
        )}
        {(item.entity_type || item.entity_id) && (
          <div className="flex gap-3 text-xs">
            {item.entity_type && (
              <span>
                <span className="text-muted-foreground">סוג:</span>{" "}
                {item.entity_type}
              </span>
            )}
            {item.entity_id && (
              <span>
                <span className="text-muted-foreground">מזהה:</span>{" "}
                {item.entity_id}
              </span>
            )}
          </div>
        )}
        {item.metadata && Object.keys(item.metadata).length > 0 && (
          <details className="text-xs">
            <summary className="cursor-pointer text-muted-foreground">
              מטא-דאטה
            </summary>
            <pre className="mt-2 bg-muted p-2 rounded overflow-auto max-h-60">
              {JSON.stringify(item.metadata, null, 2)}
            </pre>
          </details>
        )}
        <MemoryAudience item={item} />
        <p className="text-[10px] text-muted-foreground">
          נוצר{" "}
          {formatDistanceToNow(new Date(item.created_at), {
            locale: he,
            addSuffix: true,
          })}
        </p>
      </div>
    </>
  );
}

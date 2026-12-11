import type { ReactNode } from "react";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** Card frame of one work list: title, count, add button, rows or a hint. */
export function WorkSectionCard({
  icon,
  title,
  count,
  addLabel,
  onAdd,
  description,
  emptyText,
  children,
}: {
  icon: ReactNode;
  title: string;
  count: number;
  addLabel: string;
  onAdd: () => void;
  description: string;
  emptyText: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm flex items-center gap-2">
            {icon}
            {title}
            <Badge variant="secondary" className="text-[10px]">
              {count}
            </Badge>
          </CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1 text-xs"
            onClick={onAdd}
          >
            <Plus className="h-3.5 w-3.5" />
            {addLabel}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{description}</p>
      </CardHeader>
      <CardContent className="space-y-2">
        {count === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4 border border-dashed rounded-md">
            {emptyText}
          </p>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}

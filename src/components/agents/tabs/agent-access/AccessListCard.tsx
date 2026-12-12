import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { AccessRow } from "./AccessRow";

/** A card of switch rows (skins or MCP connections), or its empty line. */
export function AccessListCard({
  title,
  items,
  off,
  onToggle,
  empty,
}: {
  title: ReactNode;
  items: Array<{ key: string; name: string; label: string; sub: string }>;
  off: Set<string>;
  onToggle: (name: string) => void;
  empty: string;
}) {
  return (
    <Card className="p-4 space-y-2">
      <h2 className="font-semibold flex items-center gap-1.5 justify-end">
        {title}
      </h2>
      {items.map((it) => (
        <AccessRow
          key={it.key}
          on={!off.has(it.name)}
          label={it.label}
          sub={it.sub}
          onToggle={() => onToggle(it.name)}
        />
      ))}
      {items.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-2">
          {empty}
        </p>
      )}
    </Card>
  );
}

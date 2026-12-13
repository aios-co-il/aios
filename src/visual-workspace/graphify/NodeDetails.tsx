import { Badge } from "@/components/ui/badge";
import type { GraphifyNode } from "../hooks/useGraphify";

/** The side panel of the selected node. */
export function NodeDetails({ node }: { node: GraphifyNode }) {
  return (
    <aside className="w-80 border-r p-4 space-y-3 overflow-auto bg-background/60">
      <h3 className="font-semibold break-all">{node.label}</h3>
      <div className="space-y-1.5 text-xs">
        {node.file_type && <Badge variant="secondary">{node.file_type}</Badge>}
        {node.source_file && (
          <p className="font-mono text-muted-foreground break-all" dir="ltr">
            {node.source_file}
            {node.source_location ? `:${node.source_location}` : ""}
          </p>
        )}
        <p className="text-muted-foreground">{node.degree} קשרים בגרף המלא</p>
      </div>
    </aside>
  );
}

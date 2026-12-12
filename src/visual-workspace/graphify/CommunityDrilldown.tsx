import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import type {
  GraphifyCommunity,
  GraphifyEdge,
  GraphifyNode,
} from "../hooks/useGraphify";
import { GraphCanvas, GraphLegend } from "../components/GraphCanvas";
import { NodeDetails } from "./NodeDetails";

/** One community's subgraph, with the selected node's details. */
export function CommunityDrilldown({
  community,
  subgraph,
  selectedNode,
  onSelect,
  onBack,
}: {
  community: GraphifyCommunity;
  subgraph: {
    data?: { nodes: Array<GraphifyNode>; edges: Array<GraphifyEdge> };
    isLoading: boolean;
  };
  selectedNode: GraphifyNode | null;
  onSelect: (node: GraphifyNode | null) => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col h-full" dir="rtl">
      <div className="flex items-center gap-3 px-6 py-3 border-b">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowRight className="h-4 w-4 ml-1" />
          חזרה לכל הקהילות
        </Button>
        <div className="flex-1">
          <span className="font-semibold">{community.name}</span>
          <span className="text-xs text-muted-foreground mr-2">
            {subgraph.data
              ? `${subgraph.data.nodes.length} צמתים · ${subgraph.data.edges.length} קשרים`
              : ""}
            {community.nodes > (subgraph.data?.nodes.length ?? 0) &&
            subgraph.data
              ? ` (מציג את ${subgraph.data.nodes.length} המרכזיים מתוך ${community.nodes})`
              : ""}
          </span>
        </div>
        <GraphLegend />
      </div>
      <div className="flex flex-1 min-h-0">
        <div className="flex-1 min-w-0">
          {subgraph.isLoading ? (
            <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
              טוען גרף…
            </div>
          ) : (
            <GraphCanvas
              nodes={subgraph.data?.nodes ?? []}
              edges={subgraph.data?.edges ?? []}
              selectedId={selectedNode?.id ?? null}
              onSelect={onSelect}
            />
          )}
        </div>
        {selectedNode && <NodeDetails node={selectedNode} />}
      </div>
    </div>
  );
}

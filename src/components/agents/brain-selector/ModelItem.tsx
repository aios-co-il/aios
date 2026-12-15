import { Badge } from "@/components/ui/badge";
import { Sparkles, Zap } from "lucide-react";
import type { AiModel } from "@/hooks/useAiModels";

/** A model's label with its new / cheap / recommended badges. */
export function ModelItem({ m }: { m: AiModel }) {
  return (
    <div className="flex items-center gap-2">
      <span>{m.label}</span>
      {m.isLatest && (
        <Badge variant="secondary" className="h-4 px-1 text-[10px]">
          <Sparkles className="h-2.5 w-2.5 mr-0.5" /> חדש
        </Badge>
      )}
      {m.cheap && (
        <Badge variant="outline" className="h-4 px-1 text-[10px]">
          <Zap className="h-2.5 w-2.5 mr-0.5" /> זול
        </Badge>
      )}
      {m.recommended && (
        <Badge className="h-4 px-1 text-[10px] bg-primary/10 text-primary border-0">
          מומלץ
        </Badge>
      )}
    </div>
  );
}

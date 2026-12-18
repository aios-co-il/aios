import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QUICK_TEMPLATES } from "../../agentStepOptions";

/** A toggle that lists ready-made instructions; picking one replaces the instruction. */
export function AgentQuickTemplates({
  onApply,
}: {
  onApply: (text: string) => void;
}) {
  const [showTemplates, setShowTemplates] = useState(false);
  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-xs gap-1 h-7"
        onClick={() => setShowTemplates(!showTemplates)}
      >
        <Sparkles className="h-3 w-3" />
        {showTemplates ? "הסתר תבניות" : "תבניות מוכנות"}
      </Button>
      {showTemplates && (
        <div className="grid gap-1.5">
          {QUICK_TEMPLATES.map((tpl, i) => (
            <Button
              key={i}
              type="button"
              variant="outline"
              size="sm"
              className="text-xs h-auto py-1.5 px-2 text-right justify-end"
              onClick={() => {
                onApply(tpl.text);
                setShowTemplates(false);
              }}
            >
              {tpl.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

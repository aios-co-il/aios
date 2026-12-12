import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { AgentSkinRow } from "./types";

/** Pins skins (personas) for this step; parallel steps can each load another. */
export function AgentSkinPicker({
  skins,
  pinned,
  onToggle,
}: {
  skins: Array<AgentSkinRow>;
  pinned: Array<string>;
  onToggle: (slug: string) => void;
}) {
  return (
    <div className="space-y-2 border-t pt-4">
      <Label className="text-right block font-medium">
        סקין לשלב זה (אופציונלי)
      </Label>
      <p className="text-[11px] text-muted-foreground text-right">
        כפה תפקיד ספציפי על הסוכן בשלב זה. צמתים מקבילים יכולים כל אחד לטעון
        סקין אחר.
      </p>
      <div className="flex flex-wrap gap-1.5 justify-end">
        {skins.map((skin) => {
          const active = pinned.includes(skin.slug);
          return (
            <Button
              key={skin.slug}
              type="button"
              variant={active ? "default" : "outline"}
              size="sm"
              className="text-xs h-7 px-2.5"
              onClick={() => onToggle(skin.slug)}
            >
              {active && <Sparkles className="h-3 w-3 ml-1" />}
              {skin.name}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

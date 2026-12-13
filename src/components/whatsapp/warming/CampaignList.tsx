import { Pause, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { Campaign } from "./warmApi";

type Props = {
  campaigns: Array<Campaign>;
  dispatching: boolean;
  onResume: (campaignId: string) => void;
  onPause: (campaignId: string) => Promise<void>;
};

/** The line's recent campaigns, with resume and pause on running ones. */
export function CampaignList({
  campaigns,
  dispatching,
  onResume,
  onPause,
}: Props) {
  return (
    <div className="space-y-2">
      <Label className="text-xs text-muted-foreground">קמפיינים אחרונים</Label>
      {campaigns.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          אין עדיין קמפייני חימום.
        </p>
      ) : (
        <ul className="space-y-2">
          {campaigns.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center gap-2 rounded border p-2 text-xs"
            >
              <Badge variant="outline">{c.status}</Badge>
              <span className="font-medium">{c.name}</span>
              <span className="text-muted-foreground">
                סה״כ {c.stats?.total ?? "—"} · נשלח {c.stats?.sent ?? 0} · נכשל{" "}
                {c.stats?.failed ?? 0} · אישר {c.stats?.opted_in ?? 0}
              </span>
              {c.status === "running" && (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={dispatching}
                    onClick={() => onResume(c.id)}
                  >
                    <Play className="h-3 w-3" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onPause(c.id)}
                  >
                    <Pause className="h-3 w-3" />
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

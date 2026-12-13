import { MOOD_OPTIONS } from "../../agentToneOptions";
import type { Tables } from "@/integrations/supabase/types";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Smile } from "lucide-react";
import { toast } from "sonner";
import { Field, SectionHeader } from "./ProfileParts";

// =========================================================================
// Mood selector — swappable persona tone. Self-contained save (its own
// mutation), so it persists independently of the main profile form.
// =========================================================================

/** Save mood independently and invalidate the parent's tenant-scoped agent list. */
export function MoodCard({
  agent,
  tenantId,
}: {
  agent: Tables<"ai_agents">;
  tenantId: string | null;
}) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const current = agent.mood || "none";

  async function onChange(v: string) {
    setSaving(true);
    const { error } = await supabase
      .from("ai_agents")
      .update({ mood: v === "none" ? null : v })
      .eq("id", agent.id);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    qc.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
    const opt = MOOD_OPTIONS.find((o) => o.value === v);
    toast.success(`מצב הרוח עודכן: ${opt?.emoji} ${opt?.label}`);
  }

  const active =
    MOOD_OPTIONS.find((o) => o.value === current) ?? MOOD_OPTIONS[0];

  return (
    <Card className="p-5">
      <SectionHeader
        icon={Smile}
        title="מצב רוח"
        subtitle="טון מתחלף — משנה איך הסוכן מדבר, בלי לפגוע בדיוק או בביצוע המשימה"
      />
      <div className="grid grid-cols-1 sm:grid-cols-[2fr_3fr] gap-4 items-start">
        <Field
          label="מצב הרוח הנוכחי"
          hint={saving ? "שומר..." : "נשמר מיד עם הבחירה"}
        >
          <Select value={current} onValueChange={onChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MOOD_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.emoji} {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="rounded-lg border bg-muted/30 p-3">
          <div className="font-medium text-sm mb-1">
            {active.emoji} {active.label}
          </div>
          <p className="text-xs text-muted-foreground">{active.desc}</p>
          {current === "random" && (
            <p className="text-[11px] text-muted-foreground mt-2">
              🎲 המצב מתחלף אוטומטית כל 3 ימים.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

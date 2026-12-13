import { useQueryClient } from "@tanstack/react-query";
import type { Tables } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BrainSelector } from "../../BrainSelector";
import { Settings } from "lucide-react";
import { toast } from "sonner";
import type { ProfileForm, ProfileUpdate } from "./profileForm";
import { Field, SectionHeader } from "./ProfileParts";

/** Brain, tool-round limit and, for Carmen, dev escalation. */
export function RuntimeCard({
  agent,
  tenantId,
  form,
  update,
  carmen,
  onManageKeys,
}: {
  agent: Tables<"ai_agents">;
  tenantId: string | null;
  form: ProfileForm;
  update: ProfileUpdate;
  carmen: boolean;
  onManageKeys?: () => void;
}) {
  const qc = useQueryClient();

  return (
    <Card className="p-5">
      <SectionHeader
        icon={Settings}
        title="הגדרות ריצה"
        subtitle="המוח שבו הסוכן ישתמש ומגבלות תפעוליות"
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <Field label="המוח (LLM)" hint="ניתן לעדכן כאן או בכותרת">
          <BrainSelector
            value={agent.engine}
            onManageKeys={onManageKeys}
            onChange={async (engine) => {
              await supabase
                .from("ai_agents")
                .update({ engine })
                .eq("id", agent.id);
              qc.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
              toast.success("המוח עודכן");
            }}
          />
        </Field>
        <Field
          label="מקסימום סבבי כלים (tool rounds)"
          hint="כמה פעמים הסוכן יכול לקרוא לכלים ברצף"
        >
          <Input
            type="number"
            min={1}
            max={50}
            value={form.max_tool_rounds}
            onChange={(e) =>
              update({ max_tool_rounds: Number(e.target.value) })
            }
            className="w-32"
          />
        </Field>
        <Field
          label="גרסת Prompt"
          hint="V2 מוסיף חשיבה מובנית, תכנון, ואימות פעולות. V1 = התנהגות נוכחית"
        >
          <Select
            value={
              typeof form.metadata.prompt_version === "string"
                ? form.metadata.prompt_version || "v1"
                : "v1"
            }
            onValueChange={(v) =>
              update({ metadata: { ...form.metadata, prompt_version: v } })
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="בחר גרסה" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="v1">V1 — נוכחי (יציב)</SelectItem>
              <SelectItem value="v2">V2 — חדש (ReAct, חשיבה, אימות)</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </div>
      {carmen && (
        <div className="mt-4 pt-4 border-t">
          <Field
            label="סוכן Escalation (בשעת משבר)"
            hint="כשכרמן לא יודעת מה לעשות — למי לפנות? בחר סוכן אחד כדי למנוע כפילויות."
          >
            <Select
              value={
                typeof form.metadata.escalation_agent === "string"
                  ? form.metadata.escalation_agent || "all"
                  : "all"
              }
              onValueChange={(v) =>
                update({
                  metadata: { ...form.metadata, escalation_agent: v },
                })
              }
            >
              <SelectTrigger className="w-full max-w-xs">
                <SelectValue placeholder="בחר סוכן escalation" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">🔀 כולם (ברירת מחדל)</SelectItem>
                <SelectItem value="cursor">🖱️ Cursor בלבד</SelectItem>
                <SelectItem value="claude">⚡ Claude בלבד</SelectItem>
                <SelectItem value="manus">🤖 Manus בלבד</SelectItem>
                <SelectItem value="grok">🪐 Grok Bot בלבד</SelectItem>
                <SelectItem value="none">🚫 ללא escalation</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
      )}
    </Card>
  );
}

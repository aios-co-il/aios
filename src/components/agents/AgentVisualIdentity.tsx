import { useEffect, useId, useState } from "react";
import { useCarmenIdentity } from "@/hooks/useCarmenIdentity";
import { CarmenPortrait } from "@/components/carmen-profile/CarmenPortrait";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  draftFromAgent,
  type IdentityAgent,
} from "./visual-identity/identityDraft";
import { useIdentityActions } from "./visual-identity/useIdentityActions";

export function AgentVisualIdentity({ agent }: { agent: IdentityAgent }) {
  const identity = useCarmenIdentity();
  // Two editors can be on one page (Carmen's profile and its character editor).
  const inputId = useId();
  const [draft, setDraft] = useState(() =>
    draftFromAgent(agent.metadata, agent.name),
  );
  useEffect(
    () => setDraft(draftFromAgent(agent.metadata, agent.name)),
    [agent.id, agent.metadata, agent.name],
  );
  const { busy, createImage, save } = useIdentityActions(
    agent,
    draft,
    setDraft,
  );
  return (
    <Card className="p-5 space-y-4" dir="rtl">
      <div>
        <h3 className="font-semibold">השם והדמות בארגון שלך</h3>
        <p className="text-sm text-muted-foreground">
          בחר שם ותמונה משלך. השינויים חלים על הארגון הנוכחי.
        </p>
      </div>
      <div className="flex items-center gap-8 flex-wrap">
        <CarmenPortrait
          image={
            draft.avatarUrl || (draft.avatarPath ? identity.image : undefined)
          }
          custom={!!(draft.avatarUrl || draft.avatarPath)}
          name={draft.displayName || agent.name}
          className="carmen-portrait-large"
        />
        <div className="flex-1 min-w-48">
          <Label htmlFor={`${inputId}-display-name`}>שם לתצוגה</Label>
          <Input
            id={`${inputId}-display-name`}
            maxLength={60}
            value={draft.displayName ?? agent.name}
            disabled={busy}
            onChange={(e) =>
              setDraft({ ...draft, displayName: e.target.value })
            }
          />
        </div>
      </div>
      <Label htmlFor={`${inputId}-profile-upload`}>העלאת תמונה</Label>
      <Input
        id={`${inputId}-profile-upload`}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void createImage(file);
          }
          e.target.value = "";
        }}
      />
      <Label htmlFor={`${inputId}-image-prompt`}>יצירת דמות לפי תיאור</Label>
      <Textarea
        id={`${inputId}-image-prompt`}
        value={draft.prompt || ""}
        disabled={busy}
        maxLength={2000}
        placeholder="תארו את הדמות, הסגנון, הלבוש והצבעים…"
        onChange={(e) => setDraft({ ...draft, prompt: e.target.value })}
      />
      <p className="text-xs text-muted-foreground">
        היצירה מכוונת לדמות עם רקע שקוף, תאורה ועומק, כדי שתבלוט מעל המסגרת.
        יצירת תמונה צורכת שימוש במנוע התמונות.
      </p>
      <div className="flex gap-2 flex-wrap">
        <Button
          type="button"
          variant="outline"
          disabled={busy || !draft.prompt?.trim()}
          onClick={() => void createImage()}
        >
          {busy ? "מעבד…" : "יצירת תמונת פרופיל"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() =>
            setDraft({ ...draft, avatarUrl: undefined, avatarPath: undefined })
          }
        >
          תמונת ברירת מחדל
        </Button>
        <Button
          type="button"
          disabled={busy || !(draft.displayName ?? agent.name).trim()}
          onClick={() => void save()}
        >
          שמירת שם ותמונה
        </Button>
      </div>
    </Card>
  );
}

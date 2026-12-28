import { useId, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { PersonaLook } from "@/components/carmen/personas/PersonaLook";
import { selectWithArrows } from "@/components/carmen/personas/radioArrowKeys";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUserRole } from "@/hooks/useUserRole";
import { cn } from "@/lib/utils";
import {
  BUILTIN_PERSONAS,
  type BuiltinPersonaKey,
} from "../../../../../supabase/functions/_shared/carmen/personas";
import { useActivateAgent } from "./useActivateAgent";

const CHARACTERS: Array<BuiltinPersonaKey> = [
  "minime",
  "lilo",
  "carmen",
  "aios",
];
const MAX_NAME_LENGTH = 60;

/** Shown in an org with no agent: picks a character and a name, and activates the agent. */
export function ActivateAgentCard({ tenantId }: { tenantId: string }) {
  const fieldId = useId();
  const { isOwner, isSuperAdmin, isLoading } = useUserRole();
  const activate = useActivateAgent();
  const [character, setCharacter] = useState<BuiltinPersonaKey>(CHARACTERS[0]);
  const [typedName, setTypedName] = useState<string | null>(null);
  const name = typedName ?? BUILTIN_PERSONAS[character].displayName;

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">טוען…</p>;
  }
  if (!isOwner && !isSuperAdmin) {
    return (
      <p className="text-sm text-muted-foreground">
        עדיין אין סוכן פעיל בארגון הזה. בעלי הארגון יכולים להפעיל אותו כאן.
      </p>
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    activate.mutate({ tenantId, name: name.trim(), character });
  }

  return (
    <Card className="p-5">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <h3 className="font-semibold">הפעלת סוכן בארגון</h3>
          <p className="text-sm text-muted-foreground">
            עדיין אין סוכן פעיל בארגון הזה. בחרו דמות ושם; אפשר לשנות אותם אחר
            כך.
          </p>
        </div>
        <div
          role="radiogroup"
          aria-label="דמות"
          className="grid gap-3 sm:grid-cols-2"
          onKeyDown={(event) => {
            const next = selectWithArrows(event, CHARACTERS, character);
            const picked = CHARACTERS.find((key) => key === next);
            if (picked) {
              setCharacter(picked);
            }
          }}
        >
          {CHARACTERS.map((key) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={key === character}
              tabIndex={key === character ? 0 : -1}
              data-radio-value={key}
              onClick={() => setCharacter(key)}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-3 text-start font-semibold transition-shadow",
                key === character && "ring-2 ring-primary",
              )}
            >
              <PersonaLook look={BUILTIN_PERSONAS[key].look} builtinKey={key} />
              {BUILTIN_PERSONAS[key].displayName}
            </button>
          ))}
        </div>
        <div className="space-y-2">
          <Label htmlFor={fieldId}>שם הסוכן</Label>
          <Input
            id={fieldId}
            value={name}
            maxLength={MAX_NAME_LENGTH}
            onChange={(event) => setTypedName(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={!name.trim() || activate.isPending}>
          {activate.isPending && (
            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
          )}
          הפעלת סוכן
        </Button>
      </form>
    </Card>
  );
}

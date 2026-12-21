import { Check, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CarmenPersona } from "./carmenPersonas";
import { PersonaLook } from "./PersonaLook";
import { PERSONA_SKIN_COUNT } from "./personaPictures";

interface PersonaCardProps {
  persona: CarmenPersona;
  selected: boolean;
  /** The group's one Tab stop: the picked character, else the first. */
  focusable: boolean;
  disabled: boolean;
  /** False until the org's stored characters are known. */
  canEdit: boolean;
  onChoose: () => void;
  onEdit: () => void;
}

/** One character in the picker: its look, name and call words. */
export function PersonaCard({
  persona,
  selected,
  focusable,
  disabled,
  canEdit,
  onChoose,
  onEdit,
}: PersonaCardProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border p-3 transition-shadow",
        selected && "ring-2 ring-primary",
      )}
    >
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        aria-disabled={disabled}
        tabIndex={focusable ? 0 : -1}
        data-radio-value={persona.key}
        onClick={() => !disabled && !selected && onChoose()}
        className="flex min-w-0 flex-1 items-center gap-3 text-start"
      >
        <PersonaLook
          look={persona.look}
          builtinKey={persona.builtinKey}
          imagePath={persona.imagePath}
        />
        <span className="min-w-0">
          <span className="flex items-center gap-1 font-semibold">
            {persona.displayName}
            {selected && <Check className="h-4 w-4 text-primary" />}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {persona.callWords.length > 0
              ? `נקרא: ${persona.callWords.join(", ")}`
              : "בלי מילת הפעלה"}
            {persona.ownerUserId && " · רק אצלי"}
            {skinsMissing(persona) &&
              ` · סקינים ${Object.keys(persona.skinPaths).length}/${PERSONA_SKIN_COUNT}`}
          </span>
        </span>
      </button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`עריכת ${persona.displayName}`}
        disabled={!canEdit}
        onClick={onEdit}
      >
        <Pencil className="h-4 w-4" />
      </Button>
    </div>
  );
}

/** A character with its own picture whose role skins are not all made yet. */
function skinsMissing(persona: CarmenPersona) {
  return (
    !!persona.imagePath &&
    Object.keys(persona.skinPaths).length < PERSONA_SKIN_COUNT
  );
}

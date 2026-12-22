import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useOptionalTenant } from "@/contexts/TenantContext";
import { cn } from "@/lib/utils";
import { Field } from "./PersonaFields";
import { PersonaSkinProgress } from "./PersonaSkinProgress";
import type { CarmenPersona } from "./carmenPersonas";
import { type PictureOption, draftPersonaPictures } from "./personaPictures";
import { PersonaOwnPicture } from "./PersonaOwnPicture";

/**
 * A created character's picture: the user describes it, picks one of two
 * pictures the AI makes, and on save its role skins are made in that style.
 */
export function PersonaPictureMaker({
  persona,
  imagePath,
  onChange,
}: {
  /** The saved character, or null while it is being created. */
  persona: CarmenPersona | null;
  imagePath: string | null;
  onChange: (path: string) => void;
}) {
  const tenantId = useOptionalTenant()?.currentTenantId ?? null;
  const [description, setDescription] = useState("");
  const [options, setOptions] = useState<Array<PictureOption>>([]);
  const [making, setMaking] = useState(false);

  async function make() {
    if (!tenantId || !description.trim()) {
      return;
    }
    setMaking(true);
    try {
      setOptions(await draftPersonaPictures(tenantId, description.trim()));
    } catch (error) {
      console.error("[PersonaPictureMaker] picture failed", error);
      toast.error(
        error instanceof Error ? error.message : "יצירת התמונה נכשלה",
      );
    } finally {
      setMaking(false);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border bg-background p-3">
      <Field id="persona-picture-description" label="תמונה לדמות: תארו אותה">
        <Textarea
          id="persona-picture-description"
          rows={2}
          maxLength={1000}
          placeholder="למשל: אישה צעירה עם שיער כתום מתולתל, משקפיים עגולים וחיוך"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={making || !description.trim()}
          onClick={() => void make()}
          className="gap-1"
        >
          {making ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          {making ? "יוצרת תמונות…" : "צור תמונה"}
        </Button>
        {imagePath && options.length === 0 && (
          <PersonaOwnPicture
            path={imagePath}
            className="h-16 w-16 rounded-lg"
          />
        )}
      </div>
      {options.length > 0 && (
        <div
          role="group"
          aria-label="בחירת תמונה"
          className="flex flex-wrap gap-3"
        >
          {options.map((option, index) => (
            <button
              key={option.path}
              type="button"
              aria-pressed={option.path === imagePath}
              onClick={() => onChange(option.path)}
              className={cn(
                "rounded-lg border p-1",
                option.path === imagePath && "ring-2 ring-primary",
              )}
            >
              <img
                src={option.url}
                alt={`אפשרות ${index + 1}`}
                className="h-28 w-28 rounded-md object-contain"
              />
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        אחרי השמירה נוצרים לדמות כל הסקינים של התפקידים, באותו סגנון.
      </p>
      {persona && <PersonaSkinProgress persona={persona} />}
    </div>
  );
}

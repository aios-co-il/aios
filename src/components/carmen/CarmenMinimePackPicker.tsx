import { Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { MiniMe } from "@/components/carmen/MiniMe/MiniMe";
import {
  CLASSIC_MINIME_PACK,
  LILO_MINIME_PACK,
  SELECTABLE_MINIME_PACKS,
  type MinimePackId,
} from "../../../supabase/functions/_shared/carmen/minime-packs";
import { useCarmenMinimePack } from "@/hooks/useCarmenMinimePack";
import { useUserRole } from "@/hooks/useUserRole";
import { cn } from "@/lib/utils";
import { MiniMePackContext } from "@/components/carmen/MiniMe/miniMePack";

const OPTIONS: Array<{
  id: MinimePackId;
  title: string;
  description: string;
  previewSkin?: string;
}> = [
  {
    id: CLASSIC_MINIME_PACK,
    title: "קלאסי",
    description: "מיני מי המקורי של AIOS (זכוכית ופנינה)",
    previewSkin: "campaigner",
  },
  ...SELECTABLE_MINIME_PACKS.map((pack) => ({
    id: pack.id,
    title: pack.label,
    description: pack.description,
    previewSkin: "campaigner",
  })),
];

/**
 * Organization-level Mini Me character pack (Settings → Branding). Does not
 * change Carmen personas or which character is the org main picture.
 */
export function CarmenMinimePackPicker() {
  const { orgPackId: packId, setPackId, saving } = useCarmenMinimePack();
  const { isOwner, isSuperAdmin } = useUserRole();
  const canEdit = isOwner || isSuperAdmin;

  return (
    <section className="space-y-3" aria-labelledby="minime-pack-heading">
      <div>
        <h3 id="minime-pack-heading" className="text-lg font-semibold">
          חבילת דמויות מיני מי
        </h3>
        <p className="text-sm text-muted-foreground">
          איך הסקינים מוצגים בסגנון מיני מי. בחירה בלילו לא משנה את הדמות הראשית
          של הארגון.
        </p>
      </div>
      <div
        role="radiogroup"
        aria-labelledby="minime-pack-heading"
        className="grid gap-3 sm:grid-cols-2"
      >
        {OPTIONS.map((option) => {
          const selected = option.id === packId;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={!canEdit}
              aria-disabled={saving || !canEdit}
              onClick={() => !saving && canEdit && setPackId(option.id)}
              className="text-start"
            >
              <Card
                className={cn(
                  "flex items-center gap-4 p-4 transition-shadow hover:shadow-elevation-2",
                  selected && "ring-2 ring-primary",
                )}
              >
                <MiniMePackContext.Provider value={option.id}>
                  <MiniMe
                    skin={option.previewSkin}
                    gender="male"
                    className="h-14 w-14 shrink-0"
                  />
                </MiniMePackContext.Provider>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{option.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {option.description}
                  </p>
                </div>
                {selected && (
                  <Check className="h-5 w-5 shrink-0 text-primary" />
                )}
              </Card>
            </button>
          );
        })}
      </div>
      {packId === LILO_MINIME_PACK && (
        <p className="text-xs text-muted-foreground">
          סקינים ללא איור בחבילה (למשל SEO) ממשיכים להציג את המיני מי הקלאסי.
        </p>
      )}
    </section>
  );
}

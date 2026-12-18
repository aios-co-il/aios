import { Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { MiniMeGenderPicker } from "@/components/carmen/MiniMe/MiniMeGenderPicker";
import { useCarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";
import { useUserRole } from "@/hooks/useUserRole";
import { cn } from "@/lib/utils";
import { OPTIONS, selectWithArrows } from "./style-picker/styleOptions";
import { StylePreview } from "./style-picker/StylePreview";
import { CarmenMinimePackPicker } from "./CarmenMinimePackPicker";

const HEADING_ID = "carmen-style-heading";

/**
 * Settings card for choosing how Carmen is drawn across the system. Only
 * owners and super admins may save it (`tenant_settings` row-level security).
 */
export function CarmenStylePicker() {
  const { orgStyle, setStyle, saving } = useCarmenAvatarStyle();
  const { isOwner, isSuperAdmin } = useUserRole();
  const canEdit = isOwner || isSuperAdmin;

  return (
    <section className="space-y-4">
      <div>
        <h2 id={HEADING_ID} className="text-2xl font-bold">
          סגנון כרמן
        </h2>
        <p className="text-muted-foreground">
          איך כרמן והסקינים שלה מופיעים בכל המערכת.
          {!canEdit && " רק בעלי הארגון יכולים לשנות את הסגנון."}
        </p>
      </div>
      <div
        role="radiogroup"
        aria-labelledby={HEADING_ID}
        onKeyDown={(event) =>
          canEdit && !saving && selectWithArrows(event, orgStyle, setStyle)
        }
        className="grid gap-4 md:grid-cols-3"
      >
        {OPTIONS.map((option) => {
          const selected = option.style === orgStyle;
          return (
            <button
              key={option.style}
              type="button"
              role="radio"
              aria-checked={selected}
              data-style={option.style}
              // One Tab stop for the group; arrow keys move between options.
              tabIndex={selected ? 0 : -1}
              // While saving, stay focusable (aria-disabled) so keyboard
              // focus does not drop out of the group; clicks are ignored.
              disabled={!canEdit}
              aria-disabled={saving || !canEdit}
              onClick={() => !saving && setStyle(option.style)}
              className="text-start"
            >
              <Card
                className={cn(
                  "space-y-4 p-5 transition-shadow hover:shadow-elevation-2",
                  selected && "ring-2 ring-primary",
                )}
              >
                <StylePreview style={option.style} />
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{option.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {option.description}
                    </p>
                  </div>
                  {selected && <Check className="h-5 w-5 text-primary" />}
                </div>
              </Card>
            </button>
          );
        })}
      </div>
      {orgStyle === "minime" && (
        <>
          <CarmenMinimePackPicker />
          <MiniMeGenderPicker />
        </>
      )}
    </section>
  );
}

import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";

interface TriggerVariableBadgesProps {
  availableFields: Array<{ key: string; label: string }>;
  onInsert: (fieldKey: string) => void;
}

/** The trigger's fields as clickable badges; Facebook form fields come last, in blue. */
export function TriggerVariableBadges({
  availableFields,
  onInsert,
}: TriggerVariableBadgesProps) {
  if (availableFields.length === 0) {
    return null;
  }
  const facebookFields = availableFields.filter((f) => f.key.startsWith("fb_"));
  return (
    <div className="space-y-2">
      <Label className="text-right block text-xs text-muted-foreground">
        הכנס משתנה מהטריגר:
      </Label>
      <div className="flex flex-wrap gap-1 justify-end">
        {availableFields
          .filter((f) => !f.key.startsWith("fb_"))
          .map((field) => (
            <Badge
              key={field.key}
              variant="outline"
              className="cursor-pointer hover:bg-accent text-xs"
              onClick={() => onInsert(field.key)}
            >
              {field.label}
            </Badge>
          ))}
        {facebookFields.length > 0 && (
          <>
            <span className="text-[10px] text-blue-600 font-semibold self-center mx-1">
              |
            </span>
            {facebookFields.map((field) => (
              <Badge
                key={field.key}
                variant="outline"
                className="cursor-pointer hover:bg-blue-100 text-xs bg-blue-50 text-blue-700 border-blue-200"
                onClick={() => onInsert(field.key)}
              >
                {field.label}
              </Badge>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

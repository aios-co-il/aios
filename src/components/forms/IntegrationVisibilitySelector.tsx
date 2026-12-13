/**
 * IntegrationVisibilitySelector
 *
 * Lets the owner of a per-user integration choose who can use their connection:
 *   - private  → only the owner
 *   - org      → every member of the tenant
 *   - shared   → specific users (opens ManageIntegrationPermissionsDialog)
 *
 * The component reads the current visibility from the DB and persists changes
 * immediately when the user picks a new option.
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import { Loader2, Settings2 } from "lucide-react";
import { ManageIntegrationPermissionsDialog } from "@/components/forms/ManageIntegrationPermissionsDialog";
import { useIntegrationVisibility } from "./integration-visibility/useIntegrationVisibility";
import {
  VISIBILITY_OPTIONS,
  type Visibility,
} from "./integration-visibility/visibilityOptions";
import { VisibilityOptionRow } from "./integration-visibility/VisibilityOptionRow";

interface Props {
  integrationId: string;
  integrationName: string;
  ownerId?: string | null | undefined;
  tenantId: string;
}

/** Private / whole org / specific users for one per-user connection. */
export function IntegrationVisibilitySelector({
  integrationId,
  integrationName,
  ownerId,
  tenantId,
}: Props) {
  const [permissionsOpen, setPermissionsOpen] = useState(false);
  const { isLoading, currentVisibility, updateVisibility } =
    useIntegrationVisibility({
      integrationId,
      tenantId,
      onShared: () => setPermissionsOpen(true),
    });

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        טוען הגדרות שיתוף...
      </div>
    );
  }

  return (
    <div className="space-y-3" dir="rtl">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">נראות החיבור</span>
        {updateVisibility.isPending && (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        )}
      </div>

      <RadioGroup
        value={currentVisibility}
        onValueChange={(v) => updateVisibility.mutate(v as Visibility)}
        disabled={updateVisibility.isPending}
        className="space-y-2"
      >
        {VISIBILITY_OPTIONS.map((opt) => (
          <VisibilityOptionRow
            key={opt.value}
            opt={opt}
            integrationId={integrationId}
            selected={currentVisibility === opt.value}
            pending={updateVisibility.isPending}
          />
        ))}
      </RadioGroup>

      {/* Button to manage specific user permissions when visibility = shared */}
      {currentVisibility === "shared" && (
        <Button
          variant="outline"
          size="sm"
          className="w-full gap-2"
          onClick={() => setPermissionsOpen(true)}
        >
          <Settings2 className="h-4 w-4" />
          נהל משתמשים עם גישה
        </Button>
      )}

      <ManageIntegrationPermissionsDialog
        open={permissionsOpen}
        onOpenChange={setPermissionsOpen}
        integrationId={integrationId}
        integrationName={integrationName}
        integrationOwnerId={ownerId || ""}
      />
    </div>
  );
}

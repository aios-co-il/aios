import { ClientSelector } from "@/components/marketing/ClientSelector";
import { Label } from "@/components/ui/label";
import type { NewCreativeProjectForm } from "./useNewCreativeProject";

/** Client of the new project; locked to the header filter when one is set. */
export function ClientField({
  form,
  tenantId,
  clientLocked,
}: {
  form: NewCreativeProjectForm;
  tenantId: string;
  clientLocked: boolean;
}) {
  return (
    <div>
      <Label>שיוך לקוח</Label>
      <div className="mt-1">
        {clientLocked ? (
          <ClientSelector
            tenantId={tenantId}
            value={form.assignedClientId}
            onChange={() => undefined}
            disabled
          />
        ) : (
          <ClientSelector
            tenantId={tenantId}
            value={form.assignedClientId}
            onChange={(id) => {
              form.setAssignedClientId(id);
              form.setSelectedCopyId(null);
            }}
            allowGeneral={form.mode === "manual"}
            generalLabel="תוכן כללי — ללא לקוח"
          />
        )}
      </div>
      {clientLocked && (
        <p className="mt-2 text-xs text-muted-foreground">
          הפרויקט ייווצר עבור הלקוח שנבחר במסנן ההדר
        </p>
      )}
      {form.mode === "from_copy" && !form.assignedClientId && (
        <p className="mt-2 text-xs text-amber-600">
          מצב שיוך לקופי דורש בחירת לקוח ספציפי
        </p>
      )}
    </div>
  );
}

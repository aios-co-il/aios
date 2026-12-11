import type { FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ADS_TABLE_CREATE_DATE_RANGE_OPTIONS } from "@/lib/dashboardDateFilters";
import { AdAccountField } from "./AdAccountField";
import { AgencyClientFields } from "./AgencyClientFields";
import { ConnectionSelect } from "./ConnectionSelect";
import type { FacebookTableForm } from "./useFacebookTableForm";
import type { FacebookTableVariant } from "./variants";

interface Props {
  variant: FacebookTableVariant;
  form: FacebookTableForm;
  clientRequired: boolean;
  isPending: boolean;
  onSubmit: (event: FormEvent) => void;
  onCancel: () => void;
}

/** The fields of a Facebook ads table dialog and its create button. */
export function FacebookTableFormBody(props: Props) {
  const { variant, form, isPending } = props;
  const nameId = `${variant.idPrefix}table-name`;
  return (
    <form onSubmit={props.onSubmit} className="space-y-4">
      {form.fbIntegrations.length > 1 && (
        <ConnectionSelect
          integrations={form.fbIntegrations}
          value={form.selectedIntegrationId}
          onChange={form.setSelectedIntegrationId}
        />
      )}

      <div className="space-y-2">
        <Label htmlFor={nameId}>שם הטבלה</Label>
        <Input
          id={nameId}
          value={form.tableName}
          onChange={(event) => form.setTableName(event.target.value)}
          placeholder={variant.tableNamePlaceholder}
          autoFocus
        />
      </div>

      <AdAccountField variant={variant} form={form} />

      <div className="space-y-2">
        <Label>טווח תאריכים לסנכרון</Label>
        <Select value={form.dateRange} onValueChange={form.setDateRange}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ADS_TABLE_CREATE_DATE_RANGE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>קטגוריה (אופציונלי)</Label>
        <Input
          value={form.category}
          onChange={(event) => form.setCategory(event.target.value)}
          placeholder={variant.categoryPlaceholder}
        />
      </div>

      <AgencyClientFields form={form} clientRequired={props.clientRequired} />

      <DialogFooter>
        <Button type="button" variant="outline" onClick={props.onCancel}>
          ביטול
        </Button>
        <Button type="submit" disabled={isPending || !form.validatedAccount}>
          {isPending ? (
            <>
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
              יוצר...
            </>
          ) : (
            "צור טבלה"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

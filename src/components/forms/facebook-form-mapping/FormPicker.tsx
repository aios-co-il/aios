import { AlertCircle, Edit2, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FormMappingSection } from "./useFormMappingSection";

/** Choosing one lead form of the selected page. */
export function FormPicker({ m }: { m: FormMappingSection }) {
  const { forms, selectedPageId, hasPageToken } = m;
  const loadingForms = m.formsQuery.isLoading;
  const noForms = forms.length === 0 && !loadingForms && selectedPageId;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>בחר טופס</Label>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => m.formsQuery.refetch()}
          disabled={loadingForms}
        >
          <RefreshCw
            className={`h-4 w-4 ${loadingForms ? "animate-spin" : ""}`}
          />
        </Button>
      </div>
      <Select value={m.selectedFormId} onValueChange={m.setSelectedFormId}>
        <SelectTrigger>
          <SelectValue
            placeholder={loadingForms ? "טוען טפסים..." : "בחר טופס"}
          />
        </SelectTrigger>
        <SelectContent>
          {forms.map((form) => (
            <SelectItem key={form.id} value={form.id}>
              {form.name} ({form.status})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {noForms && !hasPageToken && (
        <Alert variant="destructive" className="mt-2">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>חסר Page Access Token</AlertTitle>
          <AlertDescription>
            <p>לא ניתן לטעון טפסים ללא Page Access Token.</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2 gap-2"
              onClick={() => m.setShowManualPageInput(true)}
            >
              <Edit2 className="h-4 w-4" />
              הזן Page Token ידנית
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {noForms && hasPageToken && (
        <p className="text-xs text-muted-foreground">
          לא נמצאו טפסי Lead Ads בעמוד זה.
        </p>
      )}
    </div>
  );
}

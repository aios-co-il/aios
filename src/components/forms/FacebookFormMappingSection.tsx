import { ListTree, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { MappedFormRow } from "./facebook-form-mapping/MappedFormRow";
import { MappingEditor } from "./facebook-form-mapping/MappingEditor";
import {
  NoTokenCard,
  TokenExpiredCard,
} from "./facebook-form-mapping/TokenNoticeCards";
import type { FacebookFormMappingProps } from "./facebook-form-mapping/types";
import { useFormMappingSection } from "./facebook-form-mapping/useFormMappingSection";

/**
 * Maps the questions of Facebook Lead Ads forms to CRM fields and sets where
 * each form's leads go (agency, client, sales people, tag).
 */
export function FacebookFormMappingSection(props: FacebookFormMappingProps) {
  const m = useFormMappingSection(props);
  const shared = !!props.sharedFromIntegrationId;

  if (!m.effectiveAccessToken) {
    return <NoTokenCard shared={shared} />;
  }
  if (m.tokenExpired) {
    return <TokenExpiredCard shared={shared} />;
  }

  const showList = m.hasMappedForms && !m.showFormEditor;
  return (
    <Card id="form-mapping-section">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <ListTree className="h-5 w-5" />
            מיפוי טפסי לידים
          </span>
          {showList && (
            <Button
              size="sm"
              onClick={() => m.setIsAddingNewForm(true)}
              className="gap-2"
            >
              <Plus className="h-4 w-4" />
              הוסף טופס
            </Button>
          )}
        </CardTitle>
        <CardDescription>
          מפה שדות מטפסי Facebook Lead Ads לשדות במערכת
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {showList && (
          <div className="space-y-3">
            <Label className="text-base font-medium">טפסים מחוברים</Label>
            {m.mappedFormIds.map((formId) => (
              <MappedFormRow key={formId} m={m} formId={formId} />
            ))}
          </div>
        )}
        {(m.showFormEditor || !m.hasMappedForms) && <MappingEditor m={m} />}
      </CardContent>
    </Card>
  );
}

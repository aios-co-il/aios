import { useEffect, useState } from "react";
import { CheckCircle2, Facebook } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FbFormStep } from "./FbFormStep";
import { FbIntegrationStep } from "./FbIntegrationStep";
import { FbPageStep } from "./FbPageStep";
import type { FacebookFormSelection, FacebookFormSettings } from "./types";
import {
  useFacebookForms,
  useFacebookIntegrations,
  useFacebookPages,
} from "./useFacebookFormSources";

/** Picks the Facebook connection, page and lead form a lead trigger listens to. */
export function FacebookFormSelectionDialog({
  open,
  onClose,
  tenantId,
  configuration,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  tenantId: string | undefined;
  configuration: FacebookFormSettings;
  onSave: (selected: FacebookFormSelection) => void;
}) {
  const [integrationId, setIntegrationId] = useState(
    configuration?.facebook_integration_id || "",
  );
  const [pageId, setPageId] = useState(configuration?.facebook_page_id || "");
  const [formId, setFormId] = useState(configuration?.facebook_form_id || "");
  const [pageSearchQuery, setPageSearchQuery] = useState("");

  // Start again from the saved selection each time the dialog opens.
  useEffect(() => {
    if (open) {
      setIntegrationId(configuration?.facebook_integration_id || "");
      setPageId(configuration?.facebook_page_id || "");
      setFormId(configuration?.facebook_form_id || "");
      setPageSearchQuery("");
    }
  }, [open, configuration]);

  const { data: integrations, isLoading: loadingIntegrations } =
    useFacebookIntegrations(tenantId, open);
  const accessToken =
    integrations?.find((i) => i.id === integrationId)?.api_key || null;
  const { data: pages, isLoading: loadingPages } = useFacebookPages(
    tenantId,
    integrationId,
    accessToken,
    open,
  );
  const selectedPage = pages?.find((p) => p.id === pageId);
  const pageToken = selectedPage?.access_token || null;
  const { data: forms, isLoading: loadingForms } = useFacebookForms(
    tenantId,
    pageId,
    accessToken,
    pageToken,
    open,
  );
  const selectedForm = forms?.find((f) => f.id === formId);
  const canSave = !!integrationId && !!pageId && !!formId;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[500px]" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-right">
            <Facebook className="h-5 w-5 text-blue-600" />
            בחירת טופס ליד מפייסבוק
          </DialogTitle>
          <DialogDescription className="text-right">
            בחר את חיבור הפייסבוק, העמוד והטופס שממנו יגיעו הלידים לאוטומציה זו.
            <br />
            <span className="text-xs text-amber-600">
              * חיבור הטופס כאן לא ישפיע על הגדרות הלידים של הארגון
            </span>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5 py-4">
          <FbIntegrationStep
            integrations={integrations}
            isLoading={loadingIntegrations}
            value={integrationId}
            onChange={(v) => {
              setIntegrationId(v);
              setPageId("");
              setFormId("");
            }}
          />
          {integrationId && (
            <FbPageStep
              pages={pages}
              isLoading={loadingPages}
              value={pageId}
              onChange={(v) => {
                setPageId(v);
                setFormId("");
              }}
              query={pageSearchQuery}
              onQueryChange={setPageSearchQuery}
            />
          )}
          {pageId && (
            <FbFormStep
              forms={forms}
              isLoading={loadingForms}
              value={formId}
              onChange={setFormId}
            />
          )}
        </div>
        <DialogFooter className="flex-row-reverse sm:flex-row-reverse gap-2">
          <Button
            disabled={!canSave}
            onClick={() =>
              onSave({
                integrationId,
                pageId,
                pageName: selectedPage?.name || pageId,
                formId,
                formName: selectedForm?.name || formId,
                formFields: selectedForm?.fields || [],
              })
            }
          >
            <CheckCircle2 className="h-4 w-4 ml-2" />
            אישור
          </Button>
          <Button variant="outline" onClick={onClose}>
            ביטול
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

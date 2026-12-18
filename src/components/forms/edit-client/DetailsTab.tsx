import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { AdditionalContacts } from "./AdditionalContacts";
import { AdsAccountFields } from "./AdsAccountFields";
import { AgencyField } from "./AgencyField";
import { CampaignersSection } from "./CampaignersSection";
import { ContactFields } from "./ContactFields";
import { FinanceFields } from "./FinanceFields";
import type { ClientFormValues } from "./schema";
import { StatusMoodFields } from "./StatusMoodFields";
import { FolderLinkField, NotesField, WebsiteField } from "./TextFields";
import { TierServicesFields } from "./TierServicesFields";
import { TimelineFields } from "./TimelineFields";
import type { EditClientState } from "./useEditClientDialog";

/** The client details form and its save and cancel buttons. */
export function DetailsTab({
  s,
  clientId,
  onOpenChange,
}: {
  s: EditClientState;
  clientId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { form, mutation } = s;

  /** Saves the form values. */
  function onSubmit(values: ClientFormValues) {
    mutation.mutate(values);
  }
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <AgencyField s={s} />
        <ContactFields s={s} />
        <AdditionalContacts c={s.contacts} />
        <FolderLinkField />
        {s.finance.showFinanceFields && <FinanceFields s={s} />}
        <WebsiteField s={s} />
        <StatusMoodFields s={s} />
        <TimelineFields s={s} />
        <NotesField s={s} />
        <TierServicesFields s={s} />
        <AdsAccountFields s={s} />
        <CampaignersSection s={s} clientId={clientId} />
        <div className="flex justify-end gap-2 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            ביטול
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending && (
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            )}
            שמור שינויים
          </Button>
        </div>
      </form>
    </Form>
  );
}

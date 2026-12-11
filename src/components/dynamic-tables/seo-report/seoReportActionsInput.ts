import type { NewSeoReportForm } from "./useNewSeoReportForm";
import type {
  AhrefsProject,
  AhrefsReportRow,
  SeoReportClient,
} from "./seoReportTypes";

/** What the dialog's two create buttons need. */
export interface SeoReportActionsInput {
  tenantId: string | null | undefined;
  tenantSlug: string;
  selectedClient: string;
  selectedClientObj: SeoReportClient | undefined;
  selectedDomain: string;
  latestReport: AhrefsReportRow | null;
  ahrefsProjects: Array<AhrefsProject>;
  form: NewSeoReportForm;
  onOpenChange: (open: boolean) => void;
}

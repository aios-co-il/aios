import {
  FacebookAdsTableDialog,
  type FacebookTableDialogProps,
} from "./facebook-table/FacebookAdsTableDialog";
import { INSIGHTS_VARIANT } from "./facebook-table/variants";

/** Creates a Facebook Insights report table from one checked ad account. */
export function FacebookTableDialog(props: FacebookTableDialogProps) {
  return <FacebookAdsTableDialog variant={INSIGHTS_VARIANT} {...props} />;
}

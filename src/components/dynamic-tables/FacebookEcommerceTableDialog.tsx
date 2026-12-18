import {
  FacebookAdsTableDialog,
  type FacebookTableDialogProps,
} from "./facebook-table/FacebookAdsTableDialog";
import { ECOMMERCE_VARIANT } from "./facebook-table/variants";

/** Creates a Facebook Ecommerce (sales) report table from one checked ad account. */
export function FacebookEcommerceTableDialog(props: FacebookTableDialogProps) {
  return <FacebookAdsTableDialog variant={ECOMMERCE_VARIANT} {...props} />;
}

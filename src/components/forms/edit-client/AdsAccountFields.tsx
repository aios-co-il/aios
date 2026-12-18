import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type { EditClientState } from "./useEditClientDialog";

/** The ads account ids and direct links. */
export function AdsAccountFields({ s }: { s: EditClientState }) {
  const { form } = s;
  return (
    <div className="grid grid-cols-2 gap-4">
      <FormField
        control={form.control}
        name="meta_ads_account_id"
        render={({ field }) => (
          <FormItem>
            <FormLabel>חשבון מודעות META</FormLabel>
            <FormControl>
              <Input placeholder="מזהה חשבון Meta Ads" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="google_ads_account_id"
        render={({ field }) => (
          <FormItem>
            <FormLabel>חשבון Google Ads</FormLabel>
            <FormControl>
              <Input placeholder="מזהה חשבון Google Ads" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="meta_ads_url"
        render={({ field }) => (
          <FormItem>
            <FormLabel>קישור ישיר לחשבון META</FormLabel>
            <FormControl>
              <Input dir="ltr" placeholder="https://" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="google_ads_url"
        render={({ field }) => (
          <FormItem>
            <FormLabel>קישור ישיר לחשבון Google Ads</FormLabel>
            <FormControl>
              <Input dir="ltr" placeholder="https://" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

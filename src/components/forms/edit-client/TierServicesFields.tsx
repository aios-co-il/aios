import { Checkbox } from "@/components/ui/checkbox";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { EditClientState } from "./useEditClientDialog";

/** The tier picker, the active services and the SEO-client box. */
export function TierServicesFields({ s }: { s: EditClientState }) {
  const { form, getFieldLabel } = s;
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="tier"
          render={({ field }) => (
            <FormItem>
              <FormLabel>דרגת לקוח (Tier)</FormLabel>
              <Select onValueChange={field.onChange} value={field.value || ""}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="בחר דרגה" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent className="bg-background">
                  <SelectItem value="A">
                    <span className="font-bold text-purple-700">
                      A — עדיפות גבוהה
                    </span>
                  </SelectItem>
                  <SelectItem value="B">
                    <span className="font-bold text-blue-700">
                      B — עדיפות בינונית
                    </span>
                  </SelectItem>
                  <SelectItem value="C">
                    <span className="font-bold text-gray-600">
                      C — עדיפות נמוכה
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="services"
          render={({ field }) => (
            <FormItem>
              <FormLabel>שירותים פעילים</FormLabel>
              <div className="flex flex-col gap-2 mt-1">
                {(
                  [
                    { key: "ppc_google", label: "PPC Google" },
                    { key: "ppc_meta", label: "PPC Meta" },
                    { key: "seo", label: "SEO" },
                    { key: "social", label: "Social" },
                    { key: "full_social", label: "Full Social" },
                    { key: "social_meta", label: "Social Meta" },
                    { key: "automation", label: "Automation" },
                  ] as Array<{ key: string; label: string }>
                ).map((svc) => (
                  <label
                    key={svc.key}
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <Checkbox
                      checked={field.value?.includes(svc.key)}
                      onCheckedChange={(checked) => {
                        const current = field.value || [];
                        field.onChange(
                          checked
                            ? [...current, svc.key]
                            : current.filter((s: string) => s !== svc.key),
                        );
                      }}
                    />
                    <span className="text-sm">{svc.label}</span>
                  </label>
                ))}
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name="is_seo_client"
        render={({ field }) => (
          <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
            <FormControl>
              <Checkbox
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            </FormControl>
            <div className="space-y-1 leading-none">
              <FormLabel className="cursor-pointer">
                {getFieldLabel("is_seo_client", "לקוח SEO")}
              </FormLabel>
            </div>
          </FormItem>
        )}
      />
    </>
  );
}

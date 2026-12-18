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

/** The required agency picker. */
export function AgencyField({ s }: { s: EditClientState }) {
  const { form, getFieldLabel, agencies } = s;
  return (
    <FormField
      control={form.control}
      name="agency_id"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{getFieldLabel("agency_id", "סוכנות")} *</FormLabel>
          <Select onValueChange={field.onChange} defaultValue={field.value}>
            <FormControl>
              <SelectTrigger>
                <SelectValue placeholder="בחר סוכנות" />
              </SelectTrigger>
            </FormControl>
            <SelectContent className="bg-background">
              {agencies?.map((agency) => (
                <SelectItem key={agency.id} value={agency.id}>
                  {agency.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

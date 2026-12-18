import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { EditClientState } from "./useEditClientDialog";

/** The folder link field. */
export function FolderLinkField() {
  return (
    <FormField
      name="folder_link"
      render={({ field }) => (
        <FormItem>
          <FormLabel>קישור לתיקייה</FormLabel>
          <FormControl>
            <Input {...field} placeholder="https://drive.google.com/..." />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** The website field. */
export function WebsiteField({ s }: { s: EditClientState }) {
  const { form, getFieldLabel } = s;
  return (
    <FormField
      control={form.control}
      name="website"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{getFieldLabel("website", "אתר")}</FormLabel>
          <FormControl>
            <Input {...field} placeholder="https://example.com" />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** The notes field. */
export function NotesField({ s }: { s: EditClientState }) {
  const { form } = s;
  return (
    <FormField
      control={form.control}
      name="notes"
      render={({ field }) => (
        <FormItem>
          <FormLabel>הערות</FormLabel>
          <FormControl>
            <Textarea {...field} rows={4} placeholder="הוסף הערות כאן..." />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

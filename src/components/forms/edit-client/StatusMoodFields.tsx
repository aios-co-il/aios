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

/** The status and mood pickers. */
export function StatusMoodFields({ s }: { s: EditClientState }) {
  const { form } = s;
  return (
    <div className="grid grid-cols-2 gap-4">
      <FormField
        control={form.control}
        name="status"
        render={({ field }) => (
          <FormItem>
            <FormLabel>סטטוס</FormLabel>
            <Select onValueChange={field.onChange} defaultValue={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent className="bg-background">
                <SelectItem value="active">פעיל</SelectItem>
                <SelectItem value="onboarding">בקליטה</SelectItem>
                <SelectItem value="paused">מושהה</SelectItem>
                <SelectItem value="ended">הסתיים</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="mood_status"
        render={({ field }) => (
          <FormItem>
            <FormLabel>מצב רוח לקוח</FormLabel>
            <Select
              onValueChange={field.onChange}
              value={field.value || "happy"}
            >
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent className="bg-background">
                <SelectItem value="happy">
                  <span className="flex items-center gap-2">
                    <span>😊</span>
                    <span className="text-green-600">לקוח מבסוט</span>
                  </span>
                </SelectItem>
                <SelectItem value="wavering">
                  <span className="flex items-center gap-2">
                    <span>😐</span>
                    <span className="text-yellow-600">לקוח מתנדנד</span>
                  </span>
                </SelectItem>
                <SelectItem value="churn_risk">
                  <span className="flex items-center gap-2">
                    <span>😟</span>
                    <span className="text-red-600">סכנת נטישה</span>
                  </span>
                </SelectItem>
                <SelectItem value="not_progressing">
                  <span className="flex items-center gap-2">
                    <span>😔</span>
                    <span className="text-orange-600">לא מתקדם</span>
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

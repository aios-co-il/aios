import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FacebookForm } from "../../facebookFormTypes";
import { FbStepLabel, FbStepLoading } from "./FbStepLabel";

/** Step 3: the lead form of the chosen page. */
export function FbFormStep({
  forms,
  isLoading,
  value,
  onChange,
}: {
  forms: Array<FacebookForm> | undefined;
  isLoading: boolean;
  value: string;
  onChange: (formId: string) => void;
}) {
  return (
    <div className="space-y-2">
      <FbStepLabel step={3} text="טופס ליד" />
      {isLoading ? (
        <FbStepLoading />
      ) : forms && forms.length > 0 ? (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="text-right">
            <SelectValue placeholder="בחר טופס..." />
          </SelectTrigger>
          <SelectContent>
            {forms.map((form) => (
              <SelectItem key={form.id} value={form.id}>
                {form.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <p className="text-sm text-muted-foreground text-right">
          לא נמצאו טפסים בדף זה.
        </p>
      )}
    </div>
  );
}

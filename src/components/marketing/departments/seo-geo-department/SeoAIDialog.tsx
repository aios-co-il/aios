import { Loader2, Sparkles, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SeoModeOptions } from "./SeoModeOptions";
import { useSeoPlanRun } from "./useSeoPlanRun";
import type { SeoItem } from "./seoItem";

/** Carmen's SEO/GEO skin: build or improve the project's plan. */
export function SeoAIDialog({
  open,
  onClose,
  item,
  hasPlan,
  onCompleted,
}: {
  open: boolean;
  onClose: () => void;
  item: SeoItem;
  hasPlan: boolean;
  onCompleted: () => Promise<void>;
}) {
  const { mode, setMode, prompt, setPrompt, months, setMonths, running, run } =
    useSeoPlanRun(item, onCompleted);
  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent
        className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-2xl overflow-y-auto"
        dir="rtl"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-emerald-500" />
            כרמן — Skin SEO/GEO
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-5 py-2">
          <SeoModeOptions
            mode={mode}
            hasPlan={hasPlan}
            onModeChange={setMode}
          />
          <div>
            <Label>
              {mode === "autopilot" ? "מה המטרה?" : "הנחיות נוספות (לא חובה)"}
            </Label>
            <Textarea
              className="mt-1 min-h-28"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="לדוגמה: לבנות סמכות בתחום אבטחת מידע לעסקים בינוניים, עם דגש על ביטויים מסחריים ועל שאלות שמקבלי החלטות שואלים ב-Google וב-ChatGPT"
            />
          </div>
          <div className="w-full sm:w-48">
            <Label>אופק תוכנית</Label>
            <Select value={months} onValueChange={setMonths}>
              <SelectTrigger className="mt-1 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1, 3, 6, 12].map((value) => (
                  <SelectItem key={value} value={String(value)}>
                    {value} חודשים
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={run}
            disabled={running || (mode === "autopilot" && !prompt.trim())}
            className="w-full gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 sm:w-auto"
          >
            {running ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <WandSparkles className="h-4 w-4" />
            )}
            {running
              ? "כרמן מנתחת ובונה תוכנית..."
              : "בני אסטרטגיה ותוכנית מלאה"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

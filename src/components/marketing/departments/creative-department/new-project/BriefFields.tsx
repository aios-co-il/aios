import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { NewCreativeProjectForm } from "./useNewCreativeProject";

/** Manual brief and copy fields, or a preview of the linked copy project. */
export function BriefFields({ form }: { form: NewCreativeProjectForm }) {
  if (form.mode === "manual") {
    return (
      <>
        <div>
          <Label>בריף / חומר גלם (אופציונלי)</Label>
          <Textarea
            className="mt-1 min-h-24"
            value={form.brief}
            onChange={(event) => form.setBrief(event.target.value)}
            placeholder="מטרה, קהל, סגנון, רפרנסים, מגבלות"
          />
        </div>
        <div>
          <Label>קופי משויך (אופציונלי)</Label>
          <Textarea
            className="mt-1 min-h-20"
            value={form.copyText}
            onChange={(event) => form.setCopyText(event.target.value)}
            placeholder="אפשר להדביק קופי ידנית או לשייך אחר כך ממחלקת הקופי"
          />
        </div>
      </>
    );
  }
  if (!form.selectedCopyItem) {
    return null;
  }
  return (
    <div className="max-h-32 overflow-y-auto rounded-xl border bg-muted/20 p-3 text-sm">
      <div className="font-semibold">קופי שיושב לפרויקט</div>
      <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
        {form.copyText || "אין טקסט קופי"}
      </p>
      {form.brief ? (
        <p className="mt-3 whitespace-pre-wrap text-xs text-muted-foreground">
          {form.brief}
        </p>
      ) : null}
    </div>
  );
}

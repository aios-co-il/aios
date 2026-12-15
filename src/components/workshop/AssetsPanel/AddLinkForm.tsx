import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** The link form: the address (Enter adds it), an optional name and the add button. */
export function AddLinkForm({
  link,
  linkTitle,
  busy,
  onLink,
  onLinkTitle,
  onAdd,
}: {
  link: string;
  linkTitle: string;
  busy: boolean;
  onLink: (value: string) => void;
  onLinkTitle: (value: string) => void;
  onAdd: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-3 sm:flex-row">
      <Input
        dir="ltr"
        value={link}
        placeholder="https://… אתר, מסמך בריף, דרייב"
        onChange={(event) => onLink(event.target.value)}
        onKeyDown={(event) => event.key === "Enter" && onAdd()}
      />
      <Input
        value={linkTitle}
        placeholder="שם (לא חובה)"
        onChange={(event) => onLinkTitle(event.target.value)}
      />
      <Button type="button" onClick={onAdd} disabled={busy}>
        הוספה
      </Button>
    </div>
  );
}

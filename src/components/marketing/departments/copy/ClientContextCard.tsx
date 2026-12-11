import { Globe, Paperclip } from "lucide-react";
import type { ClientRow } from "./types";
import { filesFromAttachments } from "../../copyPayload";

/** Shows the website and files a copy project takes from its client. */
export function ClientContextCard({ client }: { client: ClientRow }) {
  const files = filesFromAttachments(client.attachments);
  return (
    <div className="rounded-xl border bg-muted/40 p-3 text-xs leading-relaxed">
      <div className="mb-2 font-medium">נמשך אוטומטית מהלקוח</div>
      <div className="flex items-start gap-2 text-muted-foreground">
        <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {client.website ? (
          <a
            className="underline-offset-2 hover:underline"
            href={websiteHref(client.website)}
            target="_blank"
            rel="noreferrer"
          >
            {client.website}
          </a>
        ) : (
          "אין אתר משויך ללקוח"
        )}
      </div>
      <div className="mt-2 flex items-start gap-2 text-muted-foreground">
        <Paperclip className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {files.length > 0
          ? files.map((file) => file.name).join(" · ")
          : "אין קבצים בתיק הלקוח"}
      </div>
    </div>
  );
}

/** Absolute link for a client website that may lack its scheme. */
function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

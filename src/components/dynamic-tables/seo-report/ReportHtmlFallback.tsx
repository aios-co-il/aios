import DOMPurify from "dompurify";
import { Card, CardContent } from "@/components/ui/card";

const FORBID_TAGS = ["script", "style", "iframe", "object", "embed"];
const FORBID_ATTR = [
  "onerror",
  "onload",
  "onclick",
  "onmouseover",
  "onfocus",
  "onblur",
];

/** Shows a report's raw HTML body, sanitized, when it has one. */
export function ReportHtmlFallback({ html }: { html: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div
          className="prose prose-sm dark:prose-invert max-w-none text-right"
          dangerouslySetInnerHTML={{
            __html: DOMPurify.sanitize(html || "", {
              FORBID_TAGS,
              FORBID_ATTR,
            }),
          }}
        />
      </CardContent>
    </Card>
  );
}

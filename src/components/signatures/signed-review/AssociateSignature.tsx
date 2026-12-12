import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SignedDoc } from "./reviewTypes";
import { useAssociateMatches } from "./useAssociateMatches";
import { useLinkedName } from "./useLinkedName";
import { useLinkSignature } from "./useLinkSignature";

/** Who the document belongs to, or a search to link it to a lead or client. */
export function AssociateSignature({
  doc,
  tenantId,
}: {
  doc: SignedDoc;
  tenantId?: string | null;
}) {
  const [query, setQuery] = useState("");
  const linked = !!(doc.lead_id || doc.client_id);
  const { data: linkedName } = useLinkedName(doc, linked);
  const term = query.trim();
  const { data: matches = [], isFetching } = useAssociateMatches(
    tenantId,
    term,
    !linked,
  );
  const link = useLinkSignature(doc.id, tenantId, () => setQuery(""));

  if (linked) {
    return <p className="text-sm">משויך אל {linkedName || "..."}</p>;
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">המסמך לא משויך</p>
      <Input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="חפש ליד או לקוח לשיוך"
      />
      {isFetching && <p className="text-xs text-muted-foreground">מחפש...</p>}
      <div className="space-y-1">
        {matches.map((match) => (
          <Button
            key={`${match.kind}-${match.id}`}
            type="button"
            variant="outline"
            className="w-full justify-between"
            disabled={link.isPending}
            onClick={() => link.mutate(match)}
          >
            <span>{match.label}</span>
            <Badge variant="secondary">
              {match.kind === "lead" ? "ליד" : "לקוח"}
            </Badge>
          </Button>
        ))}
      </div>
    </div>
  );
}

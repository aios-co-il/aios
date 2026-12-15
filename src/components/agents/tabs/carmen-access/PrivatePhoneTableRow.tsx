import type { PrivatePhoneRow } from "@/lib/carmenPrivatePhoneAllowlist";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableCell, TableRow } from "@/components/ui/table";
import type { AccessDraft } from "./useAccessDraft";

/** One private phone: status, group surface, escalation tier, note, remove. */
export function PrivatePhoneTableRow({
  row,
  idx,
  draft,
}: {
  row: PrivatePhoneRow;
  idx: number;
  draft: AccessDraft;
}) {
  const { phones, setPhones, setPhonesDirty } = draft;

  return (
    <TableRow>
      <TableCell className="text-right">{row.label || "—"}</TableCell>
      <TableCell className="font-mono text-left" dir="ltr">
        {row.phone}
      </TableCell>
      <TableCell>
        <Badge
          variant={
            row.status === "approved" || row.source === "policy"
              ? "default"
              : "secondary"
          }
          className="text-[10px]"
        >
          {privateStatusLabel(row)}
        </Badge>
      </TableCell>
      <TableCell>
        <Checkbox
          checked={row.surfaces?.includes("whatsapp_private") ?? true}
          disabled
        />
      </TableCell>
      <TableCell>
        <Checkbox
          checked={row.surfaces?.includes("whatsapp_group") ?? false}
          onCheckedChange={(c) => {
            setPhonesDirty(true);
            const next = [...phones];
            const s = new Set(row.surfaces || ["whatsapp_private"]);
            if (c) {
              s.add("whatsapp_group");
            } else {
              s.delete("whatsapp_group");
            }
            next[idx] = { ...row, surfaces: Array.from(s) };
            setPhones(next);
          }}
        />
      </TableCell>
      <TableCell>
        <Select
          value={row.dev_escalation_tier || "none"}
          onValueChange={(v) => {
            setPhonesDirty(true);
            const next = [...phones];
            next[idx] = {
              ...row,
              dev_escalation_tier:
                v === "none" ? null : (v as "full" | "bugfix"),
            };
            setPhones(next);
          }}
        >
          <SelectTrigger className="h-8 text-right">
            <SelectValue />
          </SelectTrigger>
          <SelectContent dir="rtl">
            <SelectItem value="none">ללא פיתוח</SelectItem>
            <SelectItem value="bugfix">באגים → Cursor</SelectItem>
            <SelectItem value="full">מלא (כל הסוכנים)</SelectItem>
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell>
        <Input
          value={row.relationship_note || ""}
          placeholder="טון דיבור"
          className="h-8 text-right"
          onChange={(e) => {
            setPhonesDirty(true);
            const next = [...phones];
            next[idx] = {
              ...row,
              relationship_note: e.target.value,
            };
            setPhones(next);
          }}
        />
      </TableCell>
      <TableCell>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setPhonesDirty(true);
            setPhones(phones.filter((_, i) => i !== idx));
          }}
        >
          ×
        </Button>
      </TableCell>
    </TableRow>
  );
}

/** The status badge text: approval state first, then where the phone came from. */
function privateStatusLabel(row: PrivatePhoneRow) {
  if (row.status === "approved") {
    return "מאושר";
  }
  if (row.status === "pending") {
    return "ממתין";
  }
  if (row.source === "automation") {
    return "אוטומציה";
  }
  if (row.source === "policy") {
    return "מדיניות";
  }
  return "מאושר";
}

import { Phone } from "lucide-react";
import { toast } from "sonner";
import { normalizePrivatePhone } from "@/lib/carmenPrivatePhoneAllowlist";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PrivatePhoneTableRow } from "./PrivatePhoneTableRow";
import type { AccessDraft } from "./useAccessDraft";

/** Who may talk to Carmen in a private WhatsApp chat, with each phone's settings. */
export function PrivatePhonesCard({ draft }: { draft: AccessDraft }) {
  const { phones, newPhone, setNewPhone } = draft;

  return (
    <Card className="p-4 space-y-4 w-full">
      <h3 className="font-medium flex items-center gap-2 justify-end">
        <Phone className="h-4 w-4 shrink-0" />
        WhatsApp — שיחה פרטית
      </h3>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          value={newPhone}
          onChange={(e) => setNewPhone(e.target.value)}
          placeholder="972501234567"
          className="text-left font-mono sm:flex-1"
          dir="ltr"
        />
        <Button
          type="button"
          size="sm"
          onClick={() => addPhone(draft)}
          className="shrink-0"
        >
          הוסף מספר
        </Button>
      </div>
      <ScrollArea className="max-h-48">
        <Table dir="rtl">
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">שם</TableHead>
              <TableHead className="text-right">טלפון</TableHead>
              <TableHead className="text-right w-20">סטטוס</TableHead>
              <TableHead className="text-right w-16">פרטי</TableHead>
              <TableHead className="text-right w-16">קבוצה</TableHead>
              <TableHead className="text-right">Escalation</TableHead>
              <TableHead className="text-right">יחס</TableHead>
              <TableHead className="text-right w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {phones.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center text-sm text-muted-foreground py-6"
                >
                  אין עדיין מורשים לשיחה פרטית — הוסף מספר או סנכרן מאוטומציה.
                </TableCell>
              </TableRow>
            )}
            {phones.map((row, idx) => (
              <PrivatePhoneTableRow
                key={row.phone}
                row={row}
                idx={idx}
                draft={draft}
              />
            ))}
          </TableBody>
        </Table>
      </ScrollArea>
    </Card>
  );
}

/** Adds the typed phone to the draft unless it is too short or already listed. */
function addPhone(draft: AccessDraft) {
  const { phones, newPhone, setPhones, setPhonesDirty, setNewPhone } = draft;
  const p = normalizePrivatePhone(newPhone);
  if (p.length < 9) {
    toast.error("מספר לא תקין");
    return;
  }
  if (phones.some((x) => x.phone === p)) {
    toast.error("המספר כבר ברשימה");
    return;
  }
  setPhonesDirty(true);
  setPhones([
    ...phones,
    {
      phone: p,
      surfaces: ["whatsapp_private"],
      dev_escalation_tier: null,
      source: "policy",
    },
  ]);
  setNewPhone("");
}

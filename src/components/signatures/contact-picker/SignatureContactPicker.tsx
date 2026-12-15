import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, UserSearch } from "lucide-react";
import type { SignatureContactDetails } from "../signatureContactUtils";
import { ContactOptionList } from "./ContactOptionList";
import type { ContactOption, EntityType } from "./contactPickerTypes";
import { useContactOptions } from "./useContactOptions";

interface SignatureContactPickerProps {
  tenantId: string | null | undefined;
  onSelect: (contact: SignatureContactDetails) => void;
}

/** A popover that fills the signer from one of the tenant's leads or clients. */
export default function SignatureContactPicker({
  tenantId,
  onSelect,
}: SignatureContactPickerProps) {
  const [open, setOpen] = useState(false);
  const [entity, setEntity] = useState<EntityType>("lead");
  const [search, setSearch] = useState("");
  const { filtered, isLoading } = useContactOptions(
    tenantId,
    entity,
    open,
    search,
  );

  function handleSelect(option: ContactOption) {
    onSelect(option);
    setOpen(false);
    setSearch("");
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="shrink-0">
          <UserSearch className="h-3.5 w-3.5 ml-1" />
          מלידים / לקוחות
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="start" dir="rtl">
        <div className="space-y-3">
          <Select
            value={entity}
            onValueChange={(v) => {
              setEntity(v as EntityType);
              setSearch("");
            }}
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="lead">לידים</SelectItem>
              <SelectItem value="client">לקוחות</SelectItem>
            </SelectContent>
          </Select>

          <div className="relative">
            <Search className="absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="חיפוש לפי שם, אימייל או טלפון..."
              className="h-9 pr-8"
            />
          </div>

          <ContactOptionList
            entity={entity}
            isLoading={isLoading}
            options={filtered}
            onPick={handleSelect}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}

import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { SeoReportClient } from "./seoReportTypes";

/** A searchable client picker that marks SEO clients. */
export function ClientSearchSelect({
  clients,
  selectedClient,
  onSelect,
}: {
  clients: Array<SeoReportClient>;
  selectedClient: string;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    if (!search.trim()) {
      return clients;
    }
    const q = search.trim().toLowerCase();
    return clients.filter((c) => c.name.toLowerCase().includes(q));
  }, [clients, search]);

  const selectedName = clients.find((c) => c.id === selectedClient)?.name;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between font-normal"
        >
          {selectedName || "בחר לקוח..."}
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[--radix-popover-trigger-width] p-0"
        align="start"
      >
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="חפש לקוח..."
            className="border-0 p-0 h-8 focus-visible:ring-0 shadow-none"
          />
        </div>
        <div className="max-h-60 overflow-y-auto p-1">
          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              לא נמצאו לקוחות
            </p>
          ) : (
            filtered.map((client) => (
              <button
                key={client.id}
                onClick={() => {
                  onSelect(client.id);
                  setOpen(false);
                  setSearch("");
                }}
                className={cn(
                  "flex items-center gap-2 w-full rounded-sm px-2 py-1.5 text-sm hover:bg-accent cursor-pointer text-right",
                  selectedClient === client.id && "bg-accent",
                )}
              >
                <Check
                  className={cn(
                    "h-4 w-4 shrink-0",
                    selectedClient === client.id ? "opacity-100" : "opacity-0",
                  )}
                />
                {client.name}
                {client.is_seo_client && (
                  <Badge variant="secondary" className="text-xs mr-auto">
                    SEO
                  </Badge>
                )}
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

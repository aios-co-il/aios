import { Pencil, PenLine, Trash2 } from "lucide-react";
import { asText, timeAgo, typeLabel } from "./copyText";
import type { ClientRow, CopyItem } from "./types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProjectActions } from "./useProjectActions";
import { cn } from "@/lib/utils";

/** One project in the sidebar: its name, owner, type and age, with rename and delete. */
export function ProjectSidebarRow({
  item,
  clients,
  selectedId,
  projects,
  onSelect,
}: {
  item: CopyItem;
  clients: Array<ClientRow>;
  selectedId: string | null;
  projects: ProjectActions;
  onSelect: (id: string) => void;
}) {
  const owner = clients.find((client) => client.id === item.client_id);
  const title = item.title || "בלי שם";
  const isRenaming = projects.renamingId === item.id;
  return (
    <div
      key={item.id}
      className={cn(
        "group mb-0.5 flex w-full min-w-0 items-start gap-1 rounded-lg px-1 py-2 transition-colors group-hover/sidebar:px-2 group-focus-within/sidebar:px-2",
        selectedId === item.id ? "bg-muted" : "hover:bg-muted/60",
      )}
    >
      <div className="min-w-0 flex-1 overflow-hidden">
        {isRenaming ? (
          <Input
            autoFocus
            value={projects.renameValue}
            onChange={(event) => projects.setRenameValue(event.target.value)}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void projects.saveRename(item.id);
              }
              if (event.key === "Escape") {
                projects.setRenameValue(item.title ?? "");
                projects.setRenamingId(null);
              }
            }}
            onBlur={() => void projects.saveRename(item.id)}
            className="h-7 px-2 text-[13px]"
          />
        ) : (
          <button
            type="button"
            onClick={() => onSelect(item.id)}
            className="block w-full min-w-0 overflow-hidden text-right"
            title={title}
          >
            <div className="flex h-5 items-center justify-center group-hover/sidebar:hidden group-focus-within/sidebar:hidden">
              <PenLine className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <div className="hidden min-w-0 group-hover/sidebar:block group-focus-within/sidebar:block">
              <div
                className="block w-full truncate text-[13px] font-medium [unicode-bidi:plaintext]"
                dir="auto"
              >
                {title}
              </div>
              <div
                className="mt-0.5 block w-full truncate text-[11px] text-muted-foreground [unicode-bidi:plaintext]"
                dir="rtl"
              >
                {owner?.name || "ללא לקוח"} ·{" "}
                {typeLabel(asText(item.payload?.content_type) || "posts")} ·{" "}
                {timeAgo(item.updated_at)}
              </div>
            </div>
          </button>
        )}
      </div>
      <div
        className={cn(
          "hidden shrink-0 items-center gap-0.5 transition-opacity group-hover/sidebar:flex group-focus-within/sidebar:flex",
          selectedId === item.id
            ? "opacity-100"
            : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
        )}
      >
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground"
          title="עריכת שם"
          onClick={(event) => {
            event.stopPropagation();
            projects.startRename(item);
          }}
        >
          <Pencil className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-destructive"
          title="מחיקת פרויקט"
          onClick={(event) => {
            event.stopPropagation();
            projects.setDeleteTarget(item);
          }}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

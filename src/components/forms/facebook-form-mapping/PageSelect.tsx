import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FacebookPage } from "./types";
import type { FormMappingSection } from "./useFormMappingSection";

/** Picks a page from the ones the token reaches, with a search past 10. */
export function PageSelect({ m }: { m: FormMappingSection }) {
  const { pages, pageSearchQuery } = m;
  const loadingPages = m.pagesQuery.isLoading;
  return (
    <div className="space-y-2">
      <Select
        value={m.selectedPageId}
        onValueChange={(value) => {
          m.setSelectedPageId(value);
          m.setSelectedFormId("");
          m.setFieldMappings({});
          m.setPageSearchQuery("");
        }}
      >
        <SelectTrigger>
          <SelectValue
            placeholder={
              loadingPages
                ? "טוען עמודים..."
                : pages.length === 0
                  ? "לא נמצאו עמודים - הזן ידנית"
                  : `בחר עמוד (${pages.length} עמודים)`
            }
          />
        </SelectTrigger>
        <SelectContent className="max-h-[400px]">
          {/* Search input inside dropdown */}
          {pages.length > 10 && (
            <div className="p-2 sticky top-0 bg-popover z-10 border-b">
              <Input
                placeholder="חפש עמוד לפי שם..."
                value={pageSearchQuery}
                onChange={(e) => {
                  e.stopPropagation();
                  m.setPageSearchQuery(e.target.value);
                }}
                onKeyDown={(e) => e.stopPropagation()}
                className="h-8"
                autoFocus
              />
            </div>
          )}
          <div className="max-h-[300px] overflow-y-auto">
            {pages
              .filter(
                (page: FacebookPage) =>
                  pageSearchQuery === "" ||
                  page.name
                    .toLowerCase()
                    .includes(pageSearchQuery.toLowerCase()),
              )
              .map((page: FacebookPage) => (
                <SelectItem key={page.id} value={page.id}>
                  {page.name}
                </SelectItem>
              ))}
          </div>
        </SelectContent>
      </Select>
    </div>
  );
}

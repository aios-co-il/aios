import { PopoverClose } from "@radix-ui/react-popover";
import { Link } from "react-router-dom";

/** The bell's line for open client access requests: closes the bell and leads to their page. */
export function ClientAccessBellItem({
  count,
  slug,
}: {
  count: number;
  slug: string | undefined;
}) {
  if (!count || !slug) {
    return null;
  }
  return (
    <PopoverClose asChild>
      <Link
        to={`/t/${slug}/client-access`}
        className="block w-full rounded p-2 text-right text-sm font-medium hover:bg-muted"
      >
        בקשות שיוך ללקוחות ({count})
      </Link>
    </PopoverClose>
  );
}

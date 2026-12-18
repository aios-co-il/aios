import type { ReactNode } from "react";
import { format } from "date-fns";
import { he } from "date-fns/locale";
import { siteHref } from "@/lib/siteHref";
import type { useWorkshopClientCard } from "./useWorkshopClientCard";

type Card = ReturnType<typeof useWorkshopClientCard>;

function shortDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : format(date, "d.M");
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border bg-background/60 p-3">
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      <div className="mt-1 text-sm">{children}</div>
    </div>
  );
}

const EMPTY = <span className="text-muted-foreground">—</span>;

/** The client's SEO picture on the Workshop card: sites, reports, ranks, clicks and PBN links. */
export function ClientBlocks({
  sites,
  seoReport,
  ranks,
  gsc,
  pbn,
}: Pick<Card, "sites" | "seoReport" | "ranks" | "gsc" | "pbn">) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <Block title="אתרי וורדפרס מחוברים">
        {sites.data?.length ? (
          <ul className="space-y-0.5">
            {sites.data.map((site) => (
              <li key={site.id} className="truncate">
                <a
                  href={siteHref(site.site_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {site.site_name?.trim() || site.site_url}
                </a>
                {site.is_active === false ? (
                  <span className="text-xs text-muted-foreground">
                    {" "}
                    (לא פעיל)
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          EMPTY
        )}
      </Block>
      <Block title="דוח SEO חודשי אחרון">
        {seoReport.data?.month
          ? format(new Date(seoReport.data.month), "MMMM yyyy", {
              locale: he,
            })
          : EMPTY}
      </Block>
      <Block title="מעקב דירוגים">
        {ranks.data
          ? `${ranks.data.projects} פרויקטים · ${ranks.data.keywords} ביטויים`
          : EMPTY}
      </Block>
      <Block
        title={
          gsc.data
            ? `קליקים מ-Search Console, ${shortDate(gsc.data.start)}–${shortDate(gsc.data.end)}`
            : "קליקים מ-Search Console"
        }
      >
        {gsc.data ? (
          <>
            {gsc.data.clicks.toLocaleString("he-IL")}
            <span className="text-xs text-muted-foreground">
              {" "}
              (28 ימים, לפי ביטויים)
            </span>
          </>
        ) : (
          EMPTY
        )}
      </Block>
      <Block title="קישורי PBN שפורסמו החודש">{pbn.data ?? EMPTY}</Block>
    </div>
  );
}

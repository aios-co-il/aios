import type { ReactNode } from "react";

interface PageHeroProps {
  kicker: string;
  title: ReactNode;
  lead: string;
  /** Call-to-action buttons under the lead. */
  children?: ReactNode;
}

/** Opening block of an inner marketing page. */
export function PageHero({ kicker, title, lead, children }: PageHeroProps) {
  return (
    <section
      id="top"
      className="mx-auto max-w-6xl px-4 pb-16 pt-14 md:px-6 md:pt-20"
    >
      <span className="text-sm font-bold text-primary">{kicker}</span>
      <h1 className="mt-4 text-5xl font-black leading-[1.04] tracking-tight md:text-7xl">
        {title}
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
        {lead}
      </p>
      {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
    </section>
  );
}

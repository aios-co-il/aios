import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { AiosLogo } from "@/components/brand/AiosLogo";
import { NavLink, TalkButton } from "./LandingNav";
import { Reveal } from "./Reveal";
import { FOOTER_LINKS, TAGLINE } from "./landingContent";

/** A quiet pointer from the homepage to the partners page. */
export function PartnersStrip() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-5 border-y py-8">
        <div className="min-w-[280px] flex-1">
          <h2 className="text-2xl font-black">סוכנות שיווק או יועץ עסקי?</h2>
          <p className="mt-2 text-lg text-muted-foreground">
            אנחנו מנהלים גם בשמך: המערכת במיתוג שלך, והצוות שלנו מאחורי הקלעים.
          </p>
        </div>
        <Button asChild variant="secondary">
          <Link to="/white-label">לעמוד השותפים ←</Link>
        </Button>
      </div>
    </section>
  );
}

/** The homepage's closing call, reused on the testimonials page. */
export function FreedomClosing() {
  return (
    <ClosingSection
      title={
        <>
          בוא נבנה לך עסק
          <br />
          שנותן לך <span className="text-primary">חופש</span>.
        </>
      }
      lead="שיחת היכרות של 20 דקות. תצא ממנה עם תמונה ברורה של מה אפשר לשחרר ממך."
    />
  );
}

interface ClosingSectionProps {
  title: ReactNode;
  lead: string;
}

/** Final call to action on a navy panel. */
export function ClosingSection({ title, lead }: ClosingSectionProps) {
  return (
    <section
      id="talk"
      className="contrast-surface dark bg-background text-foreground"
    >
      <Reveal className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-4 py-24 text-center">
        <h2 className="text-4xl font-black leading-[1.06] tracking-tight md:text-6xl">
          {title}
        </h2>
        <p className="text-lg leading-relaxed text-muted-foreground">{lead}</p>
        <TalkButton size="lg" label="דברו איתנו בוואטסאפ" />
      </Reveal>
    </section>
  );
}

/** Wordmark, tagline, links and copyright; stacks and centres on phones. */
export function LandingFooter() {
  return (
    <footer className="contrast-surface dark border-t bg-background text-muted-foreground">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-9 text-center text-sm md:flex-row md:justify-between md:px-6 md:text-start">
        <AiosLogo className="text-2xl" />
        <span>{TAGLINE}</span>
        <nav
          aria-label="קישורי תחתית"
          className="flex flex-wrap justify-center gap-x-5 gap-y-2"
        >
          {FOOTER_LINKS.map((link) => (
            <NavLink
              key={link.to}
              link={link}
              className="hover:text-foreground"
            />
          ))}
        </nav>
        <span>© {new Date().getFullYear()} AIOS</span>
      </div>
    </footer>
  );
}

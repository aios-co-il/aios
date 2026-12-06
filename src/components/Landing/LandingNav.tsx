import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpLeft, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AiosLogo } from "@/components/brand/AiosLogo";
import { NAV_LINKS, WHATSAPP_URL, type LandingLink } from "./landingContent";

/** Thin sticky header: the logo and the talk button stay visible on every
 *  screen; links and login move into the menu on phones. */
export function LandingNav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="material-glass sticky top-0 z-50 border-x-0 border-t-0">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
        <a href="/#top" aria-label="AIOS">
          <AiosLogo orb className="text-2xl" />
        </a>
        <nav
          aria-label="ניווט ראשי"
          className="hidden items-center gap-7 text-sm font-medium text-muted-foreground lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              link={link}
              className="transition-colors hover:text-foreground"
            />
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="hidden lg:flex"
          >
            <Link to="/auth">התחברות</Link>
          </Button>
          <TalkButton size="sm" />
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label={open ? "סגירת תפריט" : "פתיחת תפריט"}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
      <MobileMenu open={open} onNavigate={() => setOpen(false)} />
    </header>
  );
}

/** Primary button that opens WhatsApp. */
export function TalkButton({
  size,
  label = "דברו עם MiniMe",
}: {
  size?: "sm" | "lg";
  label?: string;
}) {
  return (
    <Button asChild size={size}>
      <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
        {label}
        <ArrowUpLeft />
      </a>
    </Button>
  );
}

/** A site link: a plain anchor for `/#section` targets so the browser
 *  scrolls to the hash, a router link for pages. */
export function NavLink({
  link,
  className,
  onClick,
}: {
  link: LandingLink;
  className?: string;
  onClick?: () => void;
}) {
  if (link.to.includes("#")) {
    return (
      <a href={link.to} className={className} onClick={onClick}>
        {link.label}
      </a>
    );
  }

  return (
    <Link to={link.to} className={className} onClick={onClick}>
      {link.label}
    </Link>
  );
}

/** Collapsible link list with the login button, for small screens. */
function MobileMenu({
  open,
  onNavigate,
}: {
  open: boolean;
  onNavigate: () => void;
}) {
  return (
    <nav
      aria-label="ניווט ראשי"
      className={cn(
        "flex-col gap-1 border-t px-4 pb-4 pt-2 lg:hidden",
        open ? "flex" : "hidden",
      )}
    >
      {NAV_LINKS.map((link) => (
        <NavLink
          key={link.to}
          link={link}
          onClick={onNavigate}
          className="rounded-md px-3 py-2.5 font-medium hover:bg-accent"
        />
      ))}
      <Button asChild variant="outline" className="mt-2">
        <Link to="/auth" onClick={onNavigate}>
          התחברות
        </Link>
      </Button>
    </nav>
  );
}

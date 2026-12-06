import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroVisual } from "./HeroVisual";
import { TalkButton } from "./LandingNav";
import { BrandDot } from "./SectionHeading";
import { HERO_POINTS, INTEGRATIONS } from "./landingContent";

/** Headline, calls to action and MiniMe resting while the work gets done. */
export function HeroSection() {
  return (
    <>
      <section
        id="top"
        className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-14 pt-12 md:grid-cols-2 md:px-6 md:pb-20 md:pt-20"
      >
        <div>
          <h1 className="text-5xl font-black leading-[1.03] tracking-tight md:text-7xl">
            בונים עסק
            <br />
            שנותן לך <span className="text-primary">חופש</span>
            <BrandDot />
          </h1>
          <div className="mt-6 h-1 w-14 rounded-full bg-primary" />
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">
            מערכת הפעלה לשיווק ומכירות מבוססת בינה מלאכותית,
            <br />
            <strong className="text-xl font-black text-foreground">
              מנוהלת על ידי בעלי מקצוע.
            </strong>
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <TalkButton size="lg" label="בוא נדבר על העסק שלך" />
            <Button asChild size="lg" variant="secondary">
              <a href="#system">
                תראה איך זה עובד
                <ArrowDown />
              </a>
            </Button>
          </div>
          <ul className="mt-8 flex flex-col gap-2.5 font-medium">
            {HERO_POINTS.map((point) => (
              <li key={point} className="flex items-center gap-2.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                {point}
              </li>
            ))}
          </ul>
        </div>
        <HeroVisual />
      </section>
      <IntegrationsStrip />
    </>
  );
}

/** The channels and tools AIOS plugs into, as quiet wordmarks. */
function IntegrationsStrip() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 md:px-6">
      <ul className="flex flex-wrap items-center justify-center gap-x-9 gap-y-3 border-t pt-6">
        <li className="text-sm text-muted-foreground">מתחבר למה שכבר יש לך:</li>
        {INTEGRATIONS.map((name) => (
          <li
            key={name}
            dir="ltr"
            className="text-lg font-bold text-muted-foreground/70"
          >
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

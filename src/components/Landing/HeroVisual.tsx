import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface FloatingCard {
  label: string;
  /** Position inside the square visual. */
  place: string;
  /** Cards behind MiniMe dip under him; the ones in front only drift. */
  behind: boolean;
  delay: string;
}

const FLOATING_CARDS: Array<FloatingCard> = [
  {
    label: "ליד חדש טופל",
    place: "-top-[2%] end-[4%]",
    behind: true,
    delay: "0s",
  },
  {
    label: "הודעת וואטסאפ נשלחה",
    place: "top-[3%] -start-[1%]",
    behind: true,
    delay: "-4.5s",
  },
  {
    label: "הדשבורד התעדכן",
    place: "bottom-[17%] -end-[2%]",
    behind: false,
    delay: "-2s",
  },
  {
    label: "פגישה נקבעה ביומן",
    place: "bottom-[2%] start-[5%]",
    behind: false,
    delay: "-4s",
  },
];

/** MiniMe resting while the system's finished tasks float around him. */
export function HeroVisual() {
  return (
    <div className="relative [container-type:inline-size] mx-auto aspect-square w-full max-w-[560px]">
      {FLOATING_CARDS.filter((card) => card.behind).map((card) => (
        <TaskCard key={card.label} card={card} />
      ))}
      <img
        src="/landing/minime-relax.png"
        alt="MiniMe נח על כיסא נוח בזמן שהמערכת עובדת"
        className="absolute motion-safe:animate-landing-breathe inset-[6%] z-10 h-[88%] w-[88%] object-contain"
      />
      {FLOATING_CARDS.filter((card) => !card.behind).map((card) => (
        <TaskCard key={card.label} card={card} />
      ))}
    </div>
  );
}

/** One finished task with its green tick. */
function TaskCard({ card }: { card: FloatingCard }) {
  return (
    <div
      style={{ animationDelay: card.delay }}
      className={cn(
        "absolute flex items-center gap-2 whitespace-nowrap rounded-xl border bg-card px-3 py-2.5 text-xs font-bold shadow-elevation-2 sm:px-4 sm:py-3 sm:text-sm",
        card.place,
        card.behind
          ? "z-0 motion-safe:animate-landing-dip"
          : "z-20 motion-safe:animate-landing-drift",
      )}
    >
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground sm:h-6 sm:w-6">
        <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" />
      </span>
      {card.label}
    </div>
  );
}

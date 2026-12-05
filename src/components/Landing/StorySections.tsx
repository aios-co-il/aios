import { LineList } from "./LineList";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";
import {
  AUDIENCES,
  PROBLEMS,
  START_STEPS,
  SYSTEM_POINTS,
  TEAM_POINTS,
} from "./landingContent";

/** The owner's day today: working for the business instead of the reverse. */
export function ProblemSection() {
  return (
    <section id="why" className="border-y bg-card">
      <Reveal className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-24">
        <SectionHeading
          title="הקמת עסק שיעבוד בשבילך."
          subtitle="אז למה אתה עובד בשבילו?"
        />
        <LineList lines={PROBLEMS} />
      </Reveal>
    </section>
  );
}

/** The offer: marketing professionals and the system, sold as one. */
export function TogetherSection() {
  return (
    <section
      id="together"
      className="contrast-surface dark bg-background text-foreground"
    >
      <Reveal className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-24">
        <SectionHeading
          kicker="ניהול שיווק במיקור חוץ"
          title="טכנולוגיה וניהול שיווק."
          subtitle="ביחד. לא אחד בלי השני."
        >
          תוכנה לבד משאירה אותך להפעיל אותה. מנהל שיווק לבד עובד בלי כלים. אנחנו
          נותנים את שניהם: מחלקת שיווק שלמה שעובדת בשבילך מבחוץ, על מערכת אחת
          שבנינו בעצמנו.
        </SectionHeading>
        <div className="mt-12 grid gap-12 md:grid-cols-2">
          <PointColumn title="בעלי המקצוע" points={TEAM_POINTS} />
          <PointColumn title="המערכת" points={SYSTEM_POINTS} />
        </div>
      </Reveal>
    </section>
  );
}

/** Three steps from the first call to a running operation. */
export function StepsSection() {
  return (
    <section id="workflow" className="mx-auto max-w-6xl px-4 py-20 md:px-6">
      <Reveal>
        <SectionHeading title="איך מתחילים." subtitle="שלושה צעדים." />
        <LineList lines={START_STEPS} numbered />
        <ChipRow label="למי זה מתאים:" chips={AUDIENCES} />
      </Reveal>
    </section>
  );
}

/** A labelled row of small pills. */
export function ChipRow({
  label,
  chips,
}: {
  label: string;
  chips: Array<string>;
}) {
  return (
    <ul className="mt-8 flex flex-wrap items-center gap-2.5">
      <li className="text-sm font-bold text-muted-foreground">{label}</li>
      {chips.map((chip) => (
        <li
          key={chip}
          className="rounded-full border bg-card px-3.5 py-2 text-sm font-medium"
        >
          {chip}
        </li>
      ))}
    </ul>
  );
}

/** One side of an offer, under a green rule. */
export function PointColumn({
  title,
  points,
  lead,
}: {
  title: string;
  points: Array<string>;
  /** Sentence between the title and the points. */
  lead?: string;
}) {
  return (
    <div className="border-t-2 border-primary pt-6">
      <h3 className="text-2xl font-black">{title}</h3>
      {lead && <p className="mt-3 text-lg leading-relaxed">{lead}</p>}
      <ul className="mt-4 flex flex-col gap-3 text-lg text-muted-foreground">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </div>
  );
}

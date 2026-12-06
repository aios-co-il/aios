import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";
import type { LandingFaq } from "./landingContent";

/** MiniMe's short film on why experts and technology come together. */
export function VideoSection() {
  return (
    <section id="minime" className="border-y bg-card">
      <Reveal className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 md:grid-cols-2 md:px-6">
        <SectionHeading title="אם הגעת לכאן," subtitle="אתה כבר מבין משהו.">
          MiniMe מסביר ב-40 שניות איך מומחים וטכנולוגיה עובדים יחד, ולמה אחד בלי
          השני לא מספיק.
        </SectionHeading>
        <video
          controls
          playsInline
          preload="none"
          poster="/landing/minime-explainer.jpg"
          src="/landing/minime-explainer.mp4"
          aria-label="MiniMe מסביר איך מומחים וטכנולוגיה עובדים יחד"
          className="aspect-video w-full rounded-2xl bg-foreground object-cover"
        />
      </Reveal>
    </section>
  );
}

/** David, who runs the marketing and built the system he needed. */
export function FounderSection() {
  return (
    <section id="david" className="mx-auto max-w-6xl px-4 py-20 md:px-6">
      <Reveal className="grid items-center gap-10 md:grid-cols-[minmax(0,420px)_1fr]">
        <img
          src="/landing/founder.jpg"
          alt="דוד, הבעלים של מרקטינג קפטן ומי שבנה את AIOS"
          loading="lazy"
          className="aspect-[4/5] w-full rounded-2xl object-cover"
        />
        <div>
          <SectionHeading
            kicker="מי עומד מאחורי זה"
            title="קודם כל מנהלי שיווק."
            subtitle="את המערכת בנינו כי היינו צריכים אותה."
          >
            אני דוד, הבעלים של מרקטינג קפטן. במשך שנים ניהלנו שיווק לעסקים,
            וראינו שוב ושוב את אותה בעיה: הכלים מפוזרים, הלידים נופלים בין
            הכיסאות, ובעל העסק נשאר לחבר הכול בעצמו.
          </SectionHeading>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            אז בנינו את AIOS, קודם לעצמנו. היום הלקוחות שלנו מקבלים את שניהם: את
            הצוות שמנהל להם את השיווק, ואת המערכת שהצוות עובד עליה.
          </p>
          <figure className="mt-8 border-t pt-6">
            <blockquote className="text-2xl font-bold leading-snug">
              "דוד מנהל לי את הקמפיינים, את מועדון הלקוחות, את כל המעטפת. קפצנו
              פי שלוש במכירות."
            </blockquote>
            <figcaption className="mt-3 text-sm text-muted-foreground">
              עמנואל · רקנטי
            </figcaption>
          </figure>
          <Button asChild variant="secondary" className="mt-6">
            <Link to="/testimonials">מה הלקוחות מספרים ←</Link>
          </Button>
        </div>
      </Reveal>
    </section>
  );
}

/** Questions that open in place, separated by hairlines. */
export function FaqSection({ faqs }: { faqs: Array<LandingFaq> }) {
  return (
    <section id="faq" className="border-t bg-card">
      <Reveal className="mx-auto max-w-6xl px-4 py-20 md:px-6">
        <SectionHeading title="שאלות" subtitle="שכדאי לשאול." />
        <div className="mt-10 max-w-3xl">
          {faqs.map((faq) => (
            <details key={faq.question} className="border-t py-5">
              <summary className="cursor-pointer text-lg font-bold">
                {faq.question}
              </summary>
              <p className="mt-3 text-lg leading-relaxed text-muted-foreground">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

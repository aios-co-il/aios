import { Link } from "react-router-dom";
import { ACADEMY_LESSONS, type AcademyLesson } from "./academyLessons";

/** Every lesson as a numbered row that opens its page. */
export function LessonList() {
  return (
    <section className="border-t bg-card">
      <ol className="mx-auto max-w-6xl px-4 py-10 md:px-6">
        {ACADEMY_LESSONS.map((lesson, index) => (
          <li key={lesson.slug} className="border-b last:border-b-0">
            <Link
              to={`/academy/${lesson.slug}`}
              className="group flex flex-wrap items-baseline gap-x-10 gap-y-2 py-7"
            >
              <span dir="ltr" className="w-14 text-3xl font-black text-primary">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h2 className="min-w-[min(240px,100%)] flex-1 text-2xl font-black group-hover:text-primary">
                {lesson.title}
              </h2>
              <p className="min-w-[min(280px,100%)] flex-[2] text-lg leading-relaxed text-muted-foreground">
                {lesson.summary}
              </p>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** MiniMe's video for a lesson; it plays in place. */
export function LessonVideo({ lesson }: { lesson: AcademyLesson }) {
  return (
    <section className="mx-auto max-w-4xl px-4 md:px-6">
      <video
        controls
        playsInline
        preload="none"
        poster={`/academy/${lesson.slug}.jpg`}
        src={`/academy/${lesson.slug}.mp4`}
        aria-label={`סרטון השיעור: ${lesson.title}`}
        className="aspect-video w-full rounded-2xl bg-foreground object-cover"
      />
    </section>
  );
}

/** The article that goes with the video, closing on one thing to do. */
export function LessonArticle({ lesson }: { lesson: AcademyLesson }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-16 md:px-6">
      {lesson.sections.map((section) => (
        <section key={section.heading} className="mb-12">
          <h2 className="text-3xl font-black leading-tight">
            {section.heading}
          </h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="mt-4 text-lg leading-relaxed">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      <aside className="border-t pt-6">
        <span className="text-sm font-bold text-primary">מה עושים עכשיו</span>
        <p className="mt-2 text-2xl font-bold leading-snug">{lesson.action}</p>
      </aside>
      <Link
        to="/academy"
        className="mt-10 inline-block font-bold text-primary hover:underline"
      >
        → לכל השיעורים
      </Link>
    </article>
  );
}

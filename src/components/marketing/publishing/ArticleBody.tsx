import type { PublishingArticle } from "./types";
import type { PublishingStudioState } from "./usePublishingStudio";

/** The article as readers see it: paragraphs, headings, list, tip, infographic and FAQ. */
export function ArticleBody({
  studio,
  editingArticle,
}: {
  studio: PublishingStudioState;
  editingArticle: PublishingArticle;
}) {
  const { editorTitle } = studio;

  return (
    <div className="mx-auto mt-8 max-w-3xl space-y-5 text-base leading-8 md:text-lg">
      {(Array.isArray(editingArticle.content)
        ? editingArticle.content
        : []
      ).map((part, index) => {
        if (part.startsWith("## ")) {
          return (
            <h2 key={index} className="pt-4 text-2xl font-black md:text-3xl">
              {part.slice(3)}
            </h2>
          );
        }
        if (part.startsWith("LIST: ")) {
          return (
            <ul
              key={index}
              className="list-disc space-y-2 rounded-xl bg-muted/50 px-9 py-5"
            >
              {part
                .slice(6)
                .split("|")
                .map((item) => (
                  <li key={item}>{item.trim()}</li>
                ))}
            </ul>
          );
        }
        if (part.startsWith("TIP: ")) {
          return (
            <aside
              key={index}
              className="rounded-xl border-r-4 border-primary bg-primary/5 p-5"
            >
              <strong>כדאי לדעת</strong>
              <p className="mt-1">{part.slice(5).trim()}</p>
            </aside>
          );
        }
        return (
          <div key={index}>
            <p>{part}</p>
            {editingArticle.inline_image_url &&
              index === Math.floor(editingArticle.content.length / 2) && (
                <img
                  src={editingArticle.inline_image_url}
                  alt={editingArticle.image_alt || editorTitle}
                  className="my-8 aspect-[16/9] w-full rounded-2xl object-cover"
                  loading="lazy"
                />
              )}
          </div>
        );
      })}
      {Array.isArray(editingArticle.infographic?.items) &&
        editingArticle.infographic.items.length > 0 && (
          <section className="my-10 rounded-2xl bg-slate-950 p-6 text-white md:p-8">
            <h2 className="m-0 text-2xl font-black">
              {editingArticle.infographic.title || "הדברים החשובים בקצרה"}
            </h2>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {editingArticle.infographic.items.map((item, index) => (
                <div
                  key={`${item.label}-${index}`}
                  className="rounded-xl border border-white/15 bg-white/5 p-4"
                >
                  <div className="text-3xl font-black text-emerald-300">
                    {item.value || "•"}
                  </div>
                  <h3 className="mt-1 font-bold">{item.label}</h3>
                  {item.description && (
                    <p className="mt-1 text-sm leading-6 text-slate-300">
                      {item.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      {Array.isArray(editingArticle.faq) && editingArticle.faq.length > 0 && (
        <section className="my-10 border-t pt-8">
          <h2 className="text-2xl font-black">שאלות נפוצות</h2>
          <div className="mt-4 divide-y rounded-xl border px-5">
            {editingArticle.faq.map((item, index) => (
              <details key={`${item.question}-${index}`} className="group py-4">
                <summary className="cursor-pointer font-bold">
                  {item.question}
                </summary>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

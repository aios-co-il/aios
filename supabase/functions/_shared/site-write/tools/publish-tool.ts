/**
 * site_publish (docs/site-cms-plan.md decision 1). Without a person's approval it only opens an
 * approval card naming the draft's version, with a preview link. The approved run publishes that
 * version, and refuses if the draft changed after the card was opened.
 */
import { SiteWriteError } from "../editor.ts";
import { count, kind, pathOf } from "./args.ts";
import { previewUrl, type ToolCall } from "./context.ts";
import { documentSlug } from "./read-tools.ts";

const KIND_LABEL = {
  page: "עמוד",
  post: "פוסט",
  theme: "עיצוב",
  chrome: "תפריט ותחתית",
};

export async function publishTool({
  args,
  store,
  ctx,
}: ToolCall): Promise<unknown> {
  const docKind = kind(args);
  const doc = await store.read(docKind, documentSlug(args));
  if (!doc.documentId) {
    throw new SiteWriteError(
      "not_found",
      "nothing saved yet; save a draft first",
    );
  }

  if (ctx.approved) {
    const published = await store.publish(
      doc.documentId,
      count(args, "expected_version"),
    );
    return {
      published: true,
      kind: published.kind,
      slug: published.slug,
      version: published.version,
    };
  }

  if (doc.publishedVersion === doc.version) {
    return {
      already_published: true,
      kind: doc.kind,
      slug: doc.slug,
      version: doc.version,
    };
  }
  const path = pathOf(doc.kind, doc.slug);
  const preview = await previewUrl(store, ctx, path);
  const title = `פרסום באתר: ${KIND_LABEL[doc.kind]} ${doc.slug}`;
  const summary = `פרסום גרסה ${doc.version} של ${KIND_LABEL[doc.kind]} "${doc.slug}" באתר (${path}).`;
  const queued = await ctx.queuePublish(
    {
      kind: doc.kind,
      slug: doc.slug,
      expected_version: doc.version,
      actor_kind: ctx.actorKind,
    },
    { title, summary, previewUrl: preview.url },
  );
  return {
    pending_approval: true,
    approval_id: queued.approvalId,
    reused_open_request: queued.reused,
    action: "site_publish",
    summary,
    preview_url: preview.url,
    instruction_for_carmen:
      'הציגי למשתמש את הסיכום ואת קישור התצוגה ובקשי אישור: "לפרסם? (כן/לא)". שום דבר לא עולה לאתר עד ש-execute_pending_approval מחזיר success=true.',
  };
}

import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import { SITE_DEFAULTS } from "../../site/defaults/index.ts";
import { SiteWriteError } from "../editor.ts";
import type { SiteToolContext } from "./context.ts";
import { executeSiteTool } from "./execute.ts";
import type { PublishRequest } from "./publish-queue.ts";
import {
  type CurrentDocument,
  defaultContent,
  type SiteToolStore,
} from "./store.ts";

interface Stored {
  content: unknown;
  version: number;
  publishedVersion: number | null;
}

/** A store over a map, recording saves and publishes; its saves validate nothing. */
function fakeStore(stored: Record<string, Stored> = {}) {
  const saves: Array<{ key: string; content: unknown; expected: number }> = [];
  const publishes: Array<{ id: string; expected: number }> = [];
  const store: SiteToolStore = {
    list: () => Promise.resolve([]),
    read: (kind, slug): Promise<CurrentDocument> => {
      const row = stored[`${kind}/${slug}`];
      return Promise.resolve({
        kind,
        slug,
        content: row ? row.content : defaultContent(kind, slug),
        version: row?.version ?? 0,
        documentId: row ? `${kind}/${slug}` : null,
        publishedVersion: row?.publishedVersion ?? null,
      });
    },
    save: (kind, slug, content, expected) => {
      saves.push({ key: `${kind}/${slug}`, content, expected });
      return Promise.resolve({
        kind,
        slug,
        version: expected + 1,
        publishedVersion: null,
      });
    },
    publish: (id, expected) => {
      publishes.push({ id, expected });
      const [kind, slug] = id.split("/");
      return Promise.resolve({
        kind: kind as "page",
        slug,
        version: expected,
        publishedVersion: expected,
      });
    },
    previewToken: () => Promise.resolve({ token: "tok", expiresAt: "later" }),
    uploadFromUrl: () =>
      Promise.resolve({ file: "media:x.png", kind: "image" }),
  };
  return { store, saves, publishes };
}

function context(
  store: SiteToolStore,
  overrides: Partial<SiteToolContext> = {},
) {
  const opened: Array<string> = [];
  const queued: Array<PublishRequest> = [];
  const ctx: SiteToolContext = {
    actorUserId: "user-1",
    actorKind: "claude",
    approved: false,
    siteOrigin: "https://site.example",
    open: (actorKind) => {
      opened.push(actorKind);
      return Promise.resolve(store);
    },
    queuePublish: (request) => {
      queued.push(request);
      return Promise.resolve({ approvalId: "approval-1", reused: false });
    },
    ...overrides,
  };
  return { ctx, opened, queued };
}

describe("executeSiteTool", () => {
  it("refuses a call with no person behind it", async () => {
    const { ctx } = context(fakeStore().store, { actorUserId: null });
    const result = (await executeSiteTool("site_list_documents", {}, ctx)) as {
      error: string;
    };
    assertEquals(result.error, "human_requester_required");
  });

  it("returns a refusal from the permission check as an error", async () => {
    const { ctx } = context(fakeStore().store, {
      open: () =>
        Promise.reject(
          new SiteWriteError("forbidden", "site_editor permission required"),
        ),
    });
    const result = (await executeSiteTool("site_list_documents", {}, ctx)) as {
      error: string;
    };
    assertEquals(result.error, "forbidden");
  });

  it("edits a default section into a first draft", async () => {
    const fake = fakeStore();
    const { ctx } = context(fake.store);
    const result = (await executeSiteTool(
      "site_update_section",
      {
        page: "home",
        section_id: "top",
        props: { title: { lines: [] } },
        expected_version: 0,
      },
      ctx,
    )) as { saved: boolean; version: number };

    assertEquals([result.saved, result.version], [true, 1]);
    assertEquals(fake.saves.length, 1);
    const saved = fake.saves[0].content as typeof SITE_DEFAULTS.pages.home;
    assertEquals(saved.sections[0].props as unknown, {
      ...SITE_DEFAULTS.pages.home.sections[0].props,
      title: { lines: [] },
    });
    assertEquals(
      saved.sections.length,
      SITE_DEFAULTS.pages.home.sections.length,
    );
  });

  it("refuses an edit made from an older version", async () => {
    const fake = fakeStore({
      "page/home": {
        content: SITE_DEFAULTS.pages.home,
        version: 3,
        publishedVersion: 3,
      },
    });
    const { ctx } = context(fake.store);
    const result = (await executeSiteTool(
      "site_hide_section",
      { page: "home", section_id: "top", hidden: true, expected_version: 2 },
      ctx,
    )) as { error: string };

    assertEquals(result.error, "conflict");
    assertEquals(fake.saves, []);
  });

  it("refuses a new post on a slug that exists", async () => {
    const slug = Object.keys(SITE_DEFAULTS.posts)[0];
    const fake = fakeStore();
    const { ctx } = context(fake.store);
    const result = (await executeSiteTool(
      "site_create_post",
      { slug, post: {} },
      ctx,
    )) as { error: string };
    assertEquals(result.error, "conflict");
  });

  it("only queues a publish card, naming the draft's version and a preview link", async () => {
    const fake = fakeStore({
      "page/home": {
        content: SITE_DEFAULTS.pages.home,
        version: 4,
        publishedVersion: 2,
      },
    });
    const { ctx, queued } = context(fake.store);
    const result = (await executeSiteTool(
      "site_publish",
      { kind: "page", slug: "home" },
      ctx,
    )) as {
      pending_approval: boolean;
      preview_url: string;
    };

    assertEquals(result.pending_approval, true);
    assertEquals(
      result.preview_url,
      "https://site.example/api/preview?token=tok&path=%2F",
    );
    assertEquals(queued, [
      { kind: "page", slug: "home", expected_version: 4, actor_kind: "claude" },
    ]);
    assertEquals(fake.publishes, []);
  });

  it("publishes the approved version as the actor the card was opened by", async () => {
    const fake = fakeStore({
      "page/home": {
        content: SITE_DEFAULTS.pages.home,
        version: 4,
        publishedVersion: 2,
      },
    });
    const { ctx, opened, queued } = context(fake.store, { approved: true });
    const result = (await executeSiteTool(
      "site_publish",
      { kind: "page", slug: "home", expected_version: 4, actor_kind: "carmen" },
      ctx,
    )) as { published: boolean };

    assertEquals(result.published, true);
    assertEquals(fake.publishes, [{ id: "page/home", expected: 4 }]);
    assertEquals(opened, ["carmen"]);
    assertEquals(queued, []);
  });

  it("ignores an actor kind the model passes on an unapproved call", async () => {
    const fake = fakeStore({
      "theme/default": {
        content: SITE_DEFAULTS.theme,
        version: 1,
        publishedVersion: null,
      },
    });
    const { ctx, opened, queued } = context(fake.store);
    await executeSiteTool(
      "site_publish",
      { kind: "theme", actor_kind: "carmen" },
      ctx,
    );
    assertEquals(opened, ["claude"]);
    assertEquals(queued[0].actor_kind, "claude");
  });
});

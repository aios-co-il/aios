/** The site tools for academy posts: a new post, or changes to the fields of one. */
import { SiteWriteError } from "../editor.ts";
import { object, slug } from "./args.ts";
import type { ToolCall } from "./context.ts";
import { edit } from "./write-tools.ts";

async function createPostTool({ args, store }: ToolCall): Promise<unknown> {
  return edit(
    store,
    { ...args, expected_version: 0 },
    { kind: "post", slug: slug(args) },
    (content) => {
      if (content !== undefined) {
        throw new SiteWriteError(
          "conflict",
          "a post with this slug exists; use site_update_post",
        );
      }
      return object(args, "post");
    },
  );
}

async function updatePostTool({ args, store }: ToolCall): Promise<unknown> {
  const postSlug = slug(args);
  return edit(store, args, { kind: "post", slug: postSlug }, (content) => {
    if (content === undefined) {
      throw new SiteWriteError("not_found", `no post "${postSlug}"`);
    }
    return {
      ...(content as Record<string, unknown>),
      ...object(args, "changes"),
    };
  });
}

export const SITE_POST_HANDLERS = {
  site_create_post: createPostTool,
  site_update_post: updatePostTool,
};

import { assertEquals } from "jsr:@std/assert@1";
import { hasMcpBearer } from "./auth.ts";

Deno.test("claude-mcp bearer gate fails closed and matches exactly", () => {
  assertEquals(hasMcpBearer("s3cret", "s3cret"), true);
  assertEquals(hasMcpBearer("s3cret", " s3cret\n"), true);
  assertEquals(hasMcpBearer("s3cre", "s3cret"), false);
  assertEquals(hasMcpBearer("s3cretX", "s3cret"), false);
  assertEquals(hasMcpBearer(undefined, "s3cret"), false);
  assertEquals(hasMcpBearer("", "s3cret"), false);
  assertEquals(hasMcpBearer("anything", undefined), false);
  assertEquals(hasMcpBearer("anything", ""), false);
  assertEquals(hasMcpBearer(undefined, undefined), false);
});

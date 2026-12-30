import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import { newUploadPath, uploadAddress, uploadPathOf } from "./path.ts";

const ID = "11111111-1111-4111-8111-111111111111";
const PATH = `agent-uploads/t1/${ID}/report.png`;

Deno.test("a new path sits in the org's folder under a safe name", () => {
  const own = /^agent-uploads\/t1\/[0-9a-f-]{36}\//;
  assertMatch(newUploadPath("t1", "דוח שבועי.PNG") ?? "", own);
  assertEquals(newUploadPath("t1", "דוח.png")?.endsWith("/file.png"), true);
  assertEquals(
    newUploadPath("t1", "../../a b.pdf")?.replace(own, ""),
    "a_b.pdf",
  );
  for (const name of ["page.html", "logo.svg", "noending", "x.png/evil"]) {
    assertEquals(newUploadPath("t1", name), null);
  }
});

Deno.test("an upload is read from its path, address or signed link", () => {
  const address = uploadAddress("https://p.supabase.co/", PATH);
  const signed = `${address.replace("/object/", "/object/sign/")}?token=a.b`;
  for (const value of [PATH, address, signed]) {
    assertEquals(uploadPathOf(value, "t1"), PATH);
    assertEquals(uploadPathOf(value, "t2"), null);
  }
});

Deno.test("anything else names no upload", () => {
  for (const value of [
    null,
    "https://cdn.test/a.png",
    `project-files/t1/${ID}/a.png`,
    `agent-uploads/t1/${ID}/../../t2/a.png`,
    `agent-uploads/t1/x/a.png`,
    `agent-uploads/t1/${ID}/a.svg`,
  ]) {
    assertEquals(uploadPathOf(value, "t1"), null);
  }
});

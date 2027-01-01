import { assertEquals } from "jsr:@std/assert@1";
import { privateDetail } from "./private-details.ts";

const GROUP =
  "Dana: האוטומציה של Acme Dental לא שולחת, דברו איתי ב-052-111-2233";
const CLIENTS = ["Acme Dental", "Beta Fitness", "גמא", "א"];
const MEMORY = ["יש לי פגישה אצל הרופא ביום שלישי בבוקר ואחריה נסיעה"];

/** The check against the sample group, clients and memory. */
function check(answer: string) {
  return privateDetail(answer, GROUP, CLIENTS, MEMORY);
}

Deno.test("private details an answer may not bring to a group", async (t) => {
  const cases: Array<[string, string, ReturnType<typeof check>]> = [
    [
      "a plain result",
      "תיקנתי את האוטומציה, היא שולחת שוב מ-01.01.2027 10:30",
      null,
    ],
    ["a client the group named", "האוטומציה של Acme Dental עובדת", null],
    ["a phone the group wrote, spaced otherwise", "בדקתי עם 0521112233", null],
    [
      "ids, file names and dates",
      "קובץ 20270101140000_claude_group_connection.sql, תרחיש 10379010, 2027-01-01 12:00",
      null,
    ],
    ["a request id", "בקשה 11111111-2222-3333-4444-5555555555ab", null],
    ["another client", "ככה זה גם אצל Beta Fitness", "client"],
    ["another client after a Hebrew prefix", "כמו שעשינו לגמא", "client"],
    ["another phone", "תתקשרו ל-054 765 4321", "phone"],
    ["an international phone", "+972-54-765-4321", "phone"],
    ["an email", "כתבו ל-someone@example.com", "email"],
    ["a token", "המפתח הוא aB3dE5fG7hI9jK1lM3nO5pQ7", "secret"],
    ["a labelled password", "סיסמה: 1234", "secret"],
    [
      "the owner's memory",
      "דוד לא זמין: יש לי פגישה אצל הרופא ביום שלישי בבוקר",
      "private_memory",
    ],
  ];
  for (const [name, answer, expected] of cases) {
    await t.step(name, () => assertEquals(check(answer), expected));
  }
});

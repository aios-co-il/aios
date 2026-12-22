// Questions about Carmen herself (aboutCarmen) and how they route: never a workshop role.
import { assertStrictEquals } from "jsr:@std/assert@1";
import { aboutCarmen } from "./role-words.ts";
import { workshopRole } from "./roles.ts";

const DAVID = "יש לך גישה לתמונות של הסקינים שלך?";

Deno.test("questions about Carmen herself are recognised", () => {
  for (const text of [
    DAVID,
    "איזה סקינים יש לך?",
    "תראי לי את התמונות של הסקינים",
    "תראי לי את הפרסונות שלך",
    "מה הדמויות שלך?",
    "את יכולה לגשת לתמונות של הפרסונות שלך?",
    "יש לך גישה לקרסר?",
    "יש לך הרשאה לערוך את האתר?",
    "מה את יודעת לעשות?",
    "מה את יכולה לעשות בסדנה?",
    "מה היכולות שלך?",
    "אילו כלים יש לך?",
    "כרמן, מי את?",
    "איך את נראית?",
    "what can you do?",
    "do you have access to your skins images?",
  ]) {
    assertStrictEquals(aboutCarmen(text), true, text);
  }
});

Deno.test("work requests are not questions about Carmen", () => {
  for (const text of [
    "תכיני לי פוסט לאינסטגרם על המבצע",
    "תעשי לי תמונה של המוצר על רקע לבן",
    "את יכולה ליצור תמונה של חתול?",
    "יש לך רעיון לתמונה לפוסט?",
    "תשני את התמונה בסצנה 2",
    "תבני פרסונה ללקוח החדש",
    "מי אתם בתור מותג? תכתבי על זה פוסט",
    "סרטון על הערכים של המותג",
    "כן, מאשרת",
  ]) {
    assertStrictEquals(aboutCarmen(text), false, text);
  }
});

Deno.test(
  "a question about Carmen does not switch to the designer's brief",
  () => {
    // No current role: the workshop's own persona answers.
    assertStrictEquals(workshopRole(DAVID, null), null);
    assertStrictEquals(
      workshopRole(DAVID, null, { video: false, edit: false }),
      null,
    );
    assertStrictEquals(
      workshopRole("תראי לי את התמונות של הסקינים", null),
      null,
    );
    // A current role is kept, even in a film project.
    assertStrictEquals(workshopRole(DAVID, "video_director"), "producer");
    assertStrictEquals(
      workshopRole(DAVID, "video_editor", { video: true, edit: true }),
      "editor",
    );
    assertStrictEquals(workshopRole(DAVID, "creative_direct"), "designer");
    // A real picture request still goes to the designer.
    assertStrictEquals(workshopRole("תעשי לי תמונה למבצע", null), "designer");
  },
);

Deno.test("close variants of David's question are about Carmen too", () => {
  for (const text of [
    "תראי לי תמונה שלך",
    "יש לך תמונה של עצמך?",
    "תראי לי את התמונה של המעצבת שלך",
    "איך נראית המעצבת שלך?",
    "יש לך תמונות של הפרסונות?",
    "יש לך תמונות של הדמויות שלך?",
    "אילו יכולות יש לך?",
    "באילו סקילים את משתמשת?",
    "מה הסקין של המעצבת?",
  ]) {
    assertStrictEquals(aboutCarmen(text), true, text);
    assertStrictEquals(workshopRole(text, null), null, text);
    assertStrictEquals(
      workshopRole(text, null, { video: true, edit: false }),
      null,
      text,
    );
  }
});

Deno.test(
  "skincare, skinny jeans and work about products are not about Carmen",
  () => {
    for (const [text, role] of [
      ["תכיני סרטון לקרם סקינקר", "producer"],
      ["a reel for our skin care line", "producer"],
      ["תעשי לי מודעה לסרום סקין קר החדש", "designer"],
      ["באנר לסדרת הסקין קר שלנו", "designer"],
      ["פוסט לאינסטגרם על קרם סקין קר", "designer"],
      ["תעשי לי מודעה לג׳ינס סקיני החדש", "designer"],
      ["make an ad for our skin cream", "designer"],
      ["יש לך גישה לתמונות של המוצר? תעשי מהן מודעה", "designer"],
      ["תבני 3 פרסונות לקהל היעד", "designer"],
    ] as const) {
      assertStrictEquals(aboutCarmen(text), false, text);
      assertStrictEquals(workshopRole(text, "creative_direct"), role, text);
    }
    // On a fresh board the skincare film still goes to the producer.
    assertStrictEquals(
      workshopRole("תכיני סרטון לקרם סקינקר", null),
      "producer",
    );
  },
);

Deno.test(
  "a bare yes with no project or role stays with the workshop's own persona",
  () => {
    for (const text of ["כן", "כן, לשלוח", "כן, לשלוח ל-Cursor", "לא"]) {
      assertStrictEquals(workshopRole(text, null), null, text);
    }
    // Inside a project or with a specialist, the yes is hers.
    assertStrictEquals(workshopRole("כן", "creative_direct"), "designer");
    assertStrictEquals(
      workshopRole("כן", null, { video: false, edit: false }),
      "designer",
    );
    assertStrictEquals(
      workshopRole("כן", null, { video: true, edit: false }),
      "producer",
    );
  },
);

Deno.test(
  "a comment on a scene picked on the board stays with the film's specialist",
  () => {
    const edit = { video: true, edit: true, scene: true };
    const film = { video: true, edit: false, scene: true };
    // A skin's line talks about posts and ads: it is the scene's text, not a new post.
    for (const text of [
      "סצנה 4: תשני את המשפט ל'אני המעצבת, אני מעצבת לך פוסטים ומודעות'",
      "סצנה 2: שתגיד 'אני מריצה לך מודעות בפייסבוק'",
      "סצנה 3: שתגיד שהיא מעצבת באנרים ופוסטים",
      'שני את הכיתוב ל"מודעות שעובדות"',
    ]) {
      assertStrictEquals(workshopRole(text, "video_editor", edit), "editor");
      assertStrictEquals(
        workshopRole(text, "video_director", film),
        "producer",
      );
    }
    // Without a picked scene the same words still mean a new post.
    assertStrictEquals(
      workshopRole(
        "סצנה 2: שתגיד 'אני מריצה לך מודעות בפייסבוק'",
        "video_editor",
        {
          video: true,
          edit: true,
        },
      ),
      "designer",
    );
    // A request to make a new post, outside quotes, leaves the film.
    assertStrictEquals(
      workshopRole(
        "סצנה 3: תכיני לי גם פוסט עם התמונה הזאת",
        "video_editor",
        edit,
      ),
      "designer",
    );
    // A question about Carmen herself is answered by the current skin.
    assertStrictEquals(
      workshopRole("מה את יודעת לעשות?", "video_editor", edit),
      "editor",
    );
  },
);

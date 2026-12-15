import { assertNotStrictEquals, assertStrictEquals } from "jsr:@std/assert@1";
import { asksForVideo } from "./role-words.ts";
import { roleOfPersona, workshopRole } from "./roles.ts";

Deno.test("static creative goes to the designer", () => {
  assertStrictEquals(
    workshopRole("תכיני לי פוסט לאינסטגרם על המבצע", null),
    "designer",
  );
  assertStrictEquals(workshopRole("צריך באנר לקמפיין", null), "designer");
});

Deno.test("film concepts and generated films go to the producer", () => {
  assertStrictEquals(
    workshopRole("תני לי קונספטים לסרטון פרומו", null),
    "producer",
  );
  assertStrictEquals(
    workshopRole("תנפישי את התמונות עם ליפ סינק", null),
    "producer",
  );
});

Deno.test("a film from the user's own materials goes to the editor", () => {
  assertStrictEquals(
    workshopRole("תערכי לי סרטון מהחומרים שהעליתי", null),
    "editor",
  );
  assertStrictEquals(
    workshopRole("make a video from my footage", null),
    "editor",
  );
});

Deno.test("a reply with no signal stays with the current role", () => {
  assertStrictEquals(workshopRole("כן, מאשרת", "video_director"), "producer");
  assertStrictEquals(workshopRole("תמשיכי", "video_editor"), "editor");
  assertStrictEquals(workshopRole("תמשיכי", null), "designer");
  assertStrictEquals(roleOfPersona("workshop_editor"), "editor");
});

Deno.test(
  "the open project keeps short replies and picture edits with its specialist",
  () => {
    const film = { video: true, edit: false };
    assertStrictEquals(
      workshopRole("תמשיכי", "creative_direct", film),
      "producer",
    );
    assertStrictEquals(
      workshopRole("תשני את התמונה בסצנה 2", "creative_direct", film),
      "producer",
    );
    assertStrictEquals(
      workshopRole("תמשיכי", null, { video: true, edit: true }),
      "editor",
    );
    assertStrictEquals(
      workshopRole("תכיני גם פוסט לפיד", "video_director", film),
      "designer",
    );
    assertStrictEquals(
      workshopRole("תמשיכי", "video_director", { video: false, edit: false }),
      "producer",
    );
  },
);

Deno.test(
  "Hebrew film words match as whole words, with or without a prefix",
  () => {
    assertStrictEquals(workshopRole("תעשי לי סרט", null), "producer");
    assertStrictEquals(workshopRole("אפשר סרט?", null), "producer");
    assertStrictEquals(workshopRole("תכיני ריל", null), "producer");
    assertStrictEquals(workshopRole("תכיני ריל לאינסטגרם", null), "producer");
    assertStrictEquals(workshopRole("תכיני לי את הסרט", null), "producer");
    assertStrictEquals(workshopRole("ערכי את הסרטון", null), "editor");
    assertStrictEquals(workshopRole("פוסט על הגריל החדש", null), "designer");
    assertStrictEquals(workshopRole("פוסט לאפריל", null), "designer");
    assertStrictEquals(workshopRole("סטורי לאינסטגרם", null), "designer");
  },
);

Deno.test("brand values and history are not editing or story words", () => {
  assertStrictEquals(
    workshopRole("סרטון על הערכים של המותג", null),
    "producer",
  );
  assertStrictEquals(workshopRole("סרטון על ערכי המותג", null), "producer");
  const film = { video: true, edit: false };
  assertStrictEquals(
    workshopRole("סצנה על ההיסטוריה של המותג", "video_director", film),
    "producer",
  );
});

Deno.test(
  "an edit command without 'את' still goes to the editor, brand values do not",
  () => {
    for (const text of [
      "ערכי הסרטון שלי",
      "ערכי הקטעים לסרטון אחד",
      "קחי את הקטעים וערכי לסרטון אחד",
    ]) {
      assertStrictEquals(workshopRole(text, null, null), "editor", text);
    }
    assertNotStrictEquals(
      workshopRole("סרטון על ערכי המותג שלנו", null, null),
      "editor",
    );
  },
);

Deno.test(
  "a post or an ad about films stays with the designer; a bare film request goes to the producer",
  () => {
    for (const text of [
      "מודעה לסרטים החדשים שלנו",
      "פוסט לפסטיבל הסרטים",
      "באנר לקולנוע עם סרטי השבוע",
      "פוסט על הסרט",
    ]) {
      assertStrictEquals(workshopRole(text, null, null), "designer", text);
    }
    for (const text of ["תעשי לי סרט", "אפשר סרט?", "הסרט צריך להיות קצר"]) {
      assertStrictEquals(workshopRole(text, null, null), "producer", text);
    }
  },
);

Deno.test(
  "the deliverable named first decides between a film and a post",
  () => {
    for (const text of [
      "תעשי לי סרט לסטורי",
      "סרט קצר לסטורי באינסטגרם",
      "סרט פרסומת למודעה בפייסבוק",
    ]) {
      assertStrictEquals(workshopRole(text, null, null), "producer", text);
    }
    for (const text of ["פוסט על הסרט", "סטורי שמכריז על הסרט החדש"]) {
      assertStrictEquals(workshopRole(text, null, null), "designer", text);
    }
  },
);

Deno.test("a video ask is read from the user's own words", () => {
  assertStrictEquals(
    asksForVideo("צרי לי סרטון של הדמות בתמונה רוקדת אגדודו"),
    true,
  );
  assertStrictEquals(asksForVideo("תעשי מזה סרט קצר"), true);
  assertStrictEquals(asksForVideo("תמונה חדשה לפיד"), false);
});

Deno.test(
  "a film still being written goes to the copywriter until its script is approved",
  () => {
    const writing = { video: true, edit: false, writing: true };
    for (const message of ["השני", "תמשיכי", "תכתבי תסריט לסרטון", "כן"]) {
      assertStrictEquals(
        workshopRole(message, "video_director", writing),
        "copywriter",
        message,
      );
    }
    // Past the script, the same film is the producer's again, even from the copywriter's skin.
    const filmed = { video: true, edit: false };
    assertStrictEquals(
      workshopRole("תמשיכי", "copywriter", filmed),
      "producer",
    );
    assertStrictEquals(workshopRole("סרטון", null, filmed), "producer");
    // A film cut from the user's materials is never the copywriter's.
    assertStrictEquals(
      workshopRole("תמשיכי", null, { ...writing, edit: true }),
      "editor",
    );
    // A new post from a film being written is still the designer's.
    assertStrictEquals(
      workshopRole("תכיני גם פוסט לאינסטגרם", null, writing),
      "designer",
    );
  },
);

Deno.test(
  "the copywriter's skin carries on only while a film is written",
  () => {
    assertStrictEquals(roleOfPersona("copywriter"), "copywriter");
    // Outside a film her skin is not carried on: the message is routed afresh.
    assertStrictEquals(workshopRole("תודה", "copywriter", null), "designer");
    assertStrictEquals(
      workshopRole("תעשי את זה יותר חם", "copywriter", {
        video: false,
        edit: false,
      }),
      "designer",
    );
  },
);

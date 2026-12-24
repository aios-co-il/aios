-- Onboarding questions start from the business (David, 24.12): first the business itself (name,
-- what it does today, what it sells), then the audience and its pain, competitors and the rest of
-- the marketing brief, and last the vision: where the business is in 10 years and whether that is
-- possible in 3. The vision question has a new key (vision_10y), so an old x10_vision answer stays
-- an earlier answer. Only sets whose questions are still exactly 20261223170000's change (md5
-- below), so an org that edited its questions keeps them; intro, tone, closing and knowledge stay.
UPDATE public.onboarding_question_sets AS s
SET config = jsonb_set(s.config, '{questions}', $json$
[
  {"key": "business_offer", "section": "העסק", "text": "ספר לנו על העסק: מה שם העסק, מה אתם עושים היום, ואיזה מוצרים או שירותים אתם מוכרים?", "hint": "שם העסק, התחום ומאז מתי הוא קיים, המוצרים או השירותים, ומה הכי חשוב לקדם עכשיו: המחיר ללקוח והרווח בערך מכל עסקה."},
  {"key": "links_assets", "section": "נכסים", "text": "יש לכם אתר או עמודים ברשתות? שלח קישורים, וגם קישור ללוגו ולחומרים שיווקיים אם יש.", "hint": "כתובת האתר, פייסבוק, אינסטגרם, טיקטוק, לינקדאין, גוגל עסקים. לוגו, תמונות, סרטונים ומצגות כקישור (למשל תיקיית Drive). 'אין' זו תשובה טובה."},
  {"key": "persona", "section": "קהל", "text": "מי הקהל שלכם, ומה הכאב או הבעיה שמביאים אותו אליכם?", "hint": "הלקוח האידאלי (אזור, גיל, עסק או פרטי), הכאב או הבעיה שמביאים אותו, מה הוא כבר ניסה, ומה גורם לו להסס לפני שהוא קונה (מחיר, אמון, זמן). שאלי גם למי לא רוצים למכור."},
  {"key": "competitors", "section": "תחרות", "text": "מי 2-3 המתחרים העיקריים, ובמה הם טובים או חלשים?", "hint": "שמות או אתרים, מה כולם בתחום מציעים, מה הם עושים טוב ואיפה הם חלשים."},
  {"key": "why_us_proof", "section": "בידול", "text": "למה לקוחות בוחרים בכם ולא באחרים? יש המלצות, תוצאות או מספרים שמוכיחים את זה?", "hint": "היתרון הבלעדי (ניסיון, שיטה, שירות, מחיר, מהירות), והוכחות: המלצות, ביקורות, תוצאות של לקוחות, שנות ניסיון, מספר לקוחות. כשיש המלצות, שאלי אם מותר להשתמש בהן במודעות."},
  {"key": "past_marketing", "section": "שיווק עד היום", "text": "איפה פרסמתם עד היום, בערך כמה השקעתם, ומה עבד ומה לא?", "hint": "פלטפורמות (פייסבוק, גוגל, טיקטוק, שלטים, המלצות), סכום בערך בחודש, ומה הביא פניות או מכירות. 'עוד לא פרסמנו' זו תשובה טובה."},
  {"key": "goal", "section": "ציפיות", "text": "מה הציפיות שלך מהשיווק: לידים, מכירות או פגישות, וכמה בחודש?", "hint": "סוג התוצאה שרוצים ומספר בחודש, וגם כמה פניות מגיעות היום בחודש, מי חוזר אליהן, תוך כמה זמן, וכמה מהן נסגרות."},
  {"key": "revenue_budget", "section": "תקציב", "text": "מה המחזור החודשי בערך, וכמה תרצה להשקיע בפרסום כל חודש (סכום או אחוז)?", "hint": "מחזור לחודש (לא לשנה) בערך ותקציב מדיה חודשי, והאם התקציב כולל גם הפקת תוכן או רק פרסום. אם הוא נותן אחוז, חשבי את הסכום החודשי וחזרי עליו לאישור. אם קשה לו: מקובל 5%-10% מהמחזור."},
  {"key": "vision_10y", "section": "חזון", "text": "איפה אתה רואה את העסק בעוד 10 שנים? ואתה חושב שאפשר להגיע לשם תוך 3 שנים?", "hint": "גודל, הכנסות, לקוחות וצוות בעוד 10 שנים, ואז מה צריך לקרות, בשיווק ובהצעה, כדי להגיע לזה תוך 3 שנים."}
]
$json$::jsonb),
    updated_at = now()
WHERE s.key = 'default'
  AND md5((s.config -> 'questions')::text) = 'ff715f1635b8c4f5b1073312ac9972c8';

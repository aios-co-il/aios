-- Onboarding questions (20261223170000_onboarding_marketing_questions, then
-- 20261224060000_onboarding_business_first and 20261231121000_onboarding_natural_questions): runs
-- the migration files (\ir) on synthetic orgs.
-- The one still on the 22.12 seed gets the nine marketing questions, then the business-first ones,
-- and keeps its closing; one that edited a later question (offering unchanged), one that edited
-- the tone, and one that edited a 23.12 question keep their sets. Rolled back.
BEGIN;

CREATE TEMP TABLE qa_seed (config jsonb) ON COMMIT DROP;
INSERT INTO qa_seed VALUES ($seed$
{"tone": "את מאבחנת כמו יועצת עסקית: שואלת שאלות רכות ולא קשות, בגובה העיניים, ומוציאה כמה שיותר מידע בעדינות. כל שאלה מכסה כמה נושאים: אם התשובה עונה רק על חלק, שאלי שאלת המשך קצרה על מה שחסר. כשהתשובה קצרה או כללית, שאלי שאלת המשך אחת שמעמיקה. כשבעל העסק נתקע או לא יודע (למשל איך לחשב תקציב שיווק), הסבירי בקצרה איך בדרך כלל מחליטים וכווני אותו לתשובה, ותמיד הציעי: 'אם אתה צריך עזרה, אני אעזור לך'.",
 "intro": "היי 👋 אני העוזרת של צוות השיווק. אשאל אותך 8 שאלות על העסק, אחת בכל פעם, כדי שנבנה לך בריף ותוכנית שיווק. אין תשובות נכונות או לא נכונות, ואם משהו לא ברור אני כאן לעזור. מתחילים?",
 "questions": [
  {"key": "offering", "hint": "רשימת המוצרים או השירותים, איזה מהם משאיר הכי הרבה כסף, והיתרון הבלעדי: ידע, ניסיון, שיטה, טכנולוגיה או תהליך שמבטיח ללקוח תוצאות טובות יותר.", "text": "מה אתם מוכרים, מה הכי רווחי, ומה מבדל אתכם מהשאר?", "section": "העסק"},
  {"key": "pain_result", "hint": "הכאב או החסם שמנע מהלקוח להגיע למטרה, איך השירות מסיר אותו, מה הוא מקבל כבר בהתחלה (במספרים, בתחושות), ואיך נראים החיים או העסק שלו בסוף התהליך.", "text": "איזו בעיה אתם פותרים ללקוחות, ואיזו תוצאה הם מקבלים בסוף?", "section": "בריף"},
  {"key": "customers_sources", "hint": "הלקוחות הרווחיים והנעימים מול אלה שגוזלים זמן, מקורות הפניות (המלצות, פייסבוק, גוגל, אתר), ובערך כמה פניות בחודש וכמה מהן נסגרות.", "text": "מי הלקוחות הכי טובים שלכם, מאיפה הם מגיעים היום, וכמה מהפניות נסגרות?", "section": "העסק"},
  {"key": "competitors", "hint": "שמות, מה הגישה הסטנדרטית שכולם מציעים בתחום, מה הם עושים טוב, ומה החסרונות שלהם.", "text": "מי 2-3 המתחרים העיקריים, ובמה הם טובים?", "section": "בריף"},
  {"key": "revenue_budget", "hint": "מחזור חודשי או שנתי בערך, יעד ובתוך כמה זמן. אם קשה לחשב תקציב: מקובל 5%-10% מהמחזור, או עלות ללקוח חדש כפול מספר הלקוחות שרוצים בחודש.", "text": "מה המחזור היום, לאן רוצים להגיע, וכמה מוכנים להשקיע בשיווק?", "section": "העסק"},
  {"key": "workday_hardest", "hint": "על מה הולך רוב הזמן (לקוחות, מכירות, ניהול, אדמיניסטרציה), ומה הכי מעייף או תוקע.", "text": "איך נראה יום העבודה שלך, ומה הכי קשה לך היום?", "section": "בעל העסק"},
  {"key": "team_only_you", "hint": "עובדים, פרילנסרים וספקים ומי אחראי על מה (גם 'אני לבד' זו תשובה), מה חייב להישאר אצלך, ומה היית שמח להעביר או להפסיק.", "text": "מי בצוות, מה רק אתה יכול לעשות, ועל מה היית מוותר?", "section": "בעל העסק"},
  {"key": "x10_vision", "hint": "תמונה חופשית: גודל, צוות, לקוחות, איך נראה היום שלך, ומה מפריע לזה היום.", "text": "איך העסק שלך ייראה כשההכנסות שלו יהיו פי 10 מהיום? מה יהיה שונה בו, מה זה ידרוש ממך, ומה צריך להפסיק לעשות כדי להגיע לשם?", "section": "פי 10"}
 ]}
$seed$);

DO $setup$
DECLARE
  v_seed jsonb := (SELECT config FROM qa_seed) || '{"closing": {"phone": "0500000000"}}';
BEGIN
  IF md5((v_seed -> 'questions')::text) <> 'e1db0d3b9d6041a93e3599653904d19f' THEN
    RAISE EXCEPTION 'test seed is not the 22.12 seed';
  END IF;
  INSERT INTO public.tenants (id, name, slug) VALUES
    ('0b5e0000-0000-4000-8000-0000000000b1', 'QA ROLLBACK seed', 'qa-rollback-' || gen_random_uuid()),
    ('0b5e0000-0000-4000-8000-0000000000b2', 'QA ROLLBACK edited question', 'qa-rollback-' || gen_random_uuid()),
    ('0b5e0000-0000-4000-8000-0000000000b3', 'QA ROLLBACK edited tone', 'qa-rollback-' || gen_random_uuid());
  INSERT INTO public.onboarding_question_sets (tenant_id, config) VALUES
    ('0b5e0000-0000-4000-8000-0000000000b1', v_seed),
    ('0b5e0000-0000-4000-8000-0000000000b2',
     jsonb_set(v_seed, '{questions,7,text}', '"שאלה שהארגון כתב"')),
    ('0b5e0000-0000-4000-8000-0000000000b3',
     jsonb_set(v_seed, '{tone}', '"טון שהארגון כתב"'));
END
$setup$;

\ir ../migrations/20261223170000_onboarding_marketing_questions.sql

DO $test$
DECLARE
  v_seed jsonb := (SELECT config FROM qa_seed);
  v_config jsonb;
BEGIN
  SELECT config INTO v_config FROM public.onboarding_question_sets
  WHERE tenant_id = '0b5e0000-0000-4000-8000-0000000000b1';
  IF jsonb_array_length(v_config -> 'questions') IS DISTINCT FROM 9
     OR v_config -> 'questions' -> 0 ->> 'key' IS DISTINCT FROM 'business_offer'
     OR v_config #>> '{closing,phone}' IS DISTINCT FROM '0500000000' THEN
    RAISE EXCEPTION 'seed set was not moved to the marketing questions: %', v_config;
  END IF;

  SELECT config INTO v_config FROM public.onboarding_question_sets
  WHERE tenant_id = '0b5e0000-0000-4000-8000-0000000000b2';
  IF v_config -> 'questions' IS DISTINCT FROM jsonb_set(v_seed -> 'questions', '{7,text}', '"שאלה שהארגון כתב"')
     OR v_config -> 'questions' -> 0 ->> 'key' IS DISTINCT FROM 'offering' THEN
    RAISE EXCEPTION 'set with an edited later question was overwritten: %', v_config;
  END IF;

  SELECT config INTO v_config FROM public.onboarding_question_sets
  WHERE tenant_id = '0b5e0000-0000-4000-8000-0000000000b3';
  IF v_config ->> 'tone' IS DISTINCT FROM 'טון שהארגון כתב'
     OR v_config -> 'questions' IS DISTINCT FROM v_seed -> 'questions' THEN
    RAISE EXCEPTION 'set with an edited tone was overwritten: %', v_config;
  END IF;
END
$test$;

-- An org that edited one of the 23.12 questions before the second migration.
INSERT INTO public.tenants (id, name, slug)
VALUES ('0b5e0000-0000-4000-8000-0000000000b4', 'QA ROLLBACK edited 23.12', 'qa-rollback-' || gen_random_uuid());
INSERT INTO public.onboarding_question_sets (tenant_id, config)
SELECT '0b5e0000-0000-4000-8000-0000000000b4',
       jsonb_set(config, '{questions,2,text}', '"קהל שהארגון כתב"')
FROM public.onboarding_question_sets
WHERE tenant_id = '0b5e0000-0000-4000-8000-0000000000b1';

\ir ../migrations/20261224060000_onboarding_business_first.sql

DO $test2$
DECLARE
  v_config jsonb;
BEGIN
  SELECT config INTO v_config FROM public.onboarding_question_sets
  WHERE tenant_id = '0b5e0000-0000-4000-8000-0000000000b1';
  IF jsonb_array_length(v_config -> 'questions') IS DISTINCT FROM 9
     OR coalesce(v_config -> 'questions' -> 0 ->> 'text', '') NOT LIKE 'ספר לנו על העסק%'
     OR v_config -> 'questions' -> 8 ->> 'key' IS DISTINCT FROM 'vision_10y'
     OR coalesce(v_config -> 'questions' -> 8 ->> 'text', '') NOT LIKE '%10 שנים%3 שנים%'
     OR v_config #>> '{closing,phone}' IS DISTINCT FROM '0500000000' THEN
    RAISE EXCEPTION 'marketing set was not moved to the business-first questions: %', v_config;
  END IF;

  SELECT config INTO v_config FROM public.onboarding_question_sets
  WHERE tenant_id = '0b5e0000-0000-4000-8000-0000000000b4';
  IF v_config -> 'questions' -> 2 ->> 'text' IS DISTINCT FROM 'קהל שהארגון כתב'
     OR coalesce(v_config -> 'questions' -> 0 ->> 'text', 'ספר לנו על העסק') LIKE 'ספר לנו על העסק%' THEN
    RAISE EXCEPTION 'set with an edited 23.12 question was overwritten: %', v_config;
  END IF;

  SELECT config INTO v_config FROM public.onboarding_question_sets
  WHERE tenant_id = '0b5e0000-0000-4000-8000-0000000000b2';
  IF v_config -> 'questions' -> 0 ->> 'key' IS DISTINCT FROM 'offering' THEN
    RAISE EXCEPTION 'set with an edited 22.12 question was overwritten: %', v_config;
  END IF;
END
$test2$;

\ir ../migrations/20261231121000_onboarding_natural_questions.sql

DO $test3$
DECLARE
  v_config jsonb;
BEGIN
  SELECT config INTO v_config FROM public.onboarding_question_sets
  WHERE tenant_id = '0b5e0000-0000-4000-8000-0000000000b1';
  IF NOT (v_config -> 'questions') @> '[{"key": "unit_economics"}, {"key": "lead_handling"}, {"key": "hesitation"}]'
     OR v_config -> 'questions' -> -1 ->> 'key' IS DISTINCT FROM 'vision_10y'
     OR v_config ->> 'intro' LIKE '%9 שאלות%'
     OR v_config #>> '{closing,phone}' IS DISTINCT FROM '0500000000' THEN
    RAISE EXCEPTION 'business-first set was not moved to the natural questions: %', v_config;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.onboarding_question_sets
    WHERE tenant_id IN (
      '0b5e0000-0000-4000-8000-0000000000b2',
      '0b5e0000-0000-4000-8000-0000000000b3',
      '0b5e0000-0000-4000-8000-0000000000b4'
    ) AND config -> 'questions' @> '[{"key": "unit_economics"}]'
  ) THEN
    RAISE EXCEPTION 'a set its org edited was overwritten';
  END IF;
END
$test3$;

ROLLBACK;

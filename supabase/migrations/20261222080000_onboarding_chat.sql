-- Lilo's onboarding chat: a personal link per client or lead opens a chat in which Lilo asks the
-- org's onboarding questions one at a time; the answers go to the client's or lead's card and,
-- for a client, to the marketing department as a work item.
--
-- 1. onboarding_question_sets: the questions and tone per org, as one editable JSON document.
--    Editing a row changes the chat without a deploy. Seeded below for MarketingCaptain
--    (Production) and the Demo Agency seed org (Staging), where they exist.
-- 2. onboarding_links: one link per invitation. Only the SHA-256 of its token is stored; the org,
--    the client or lead and the question set come from this row, never from the visitor.
-- 3. onboarding_messages: the conversation.
-- 4. onboarding_claim_turn: records one visitor message under a row lock and the turn limit.
--
-- Nobody but the service role reads or writes these tables: RLS is on with no policy, and the
-- edge functions onboarding-link (signed-in staff) and onboarding-chat (the link holder) are the
-- only doors. No existing table, trigger or policy changes.

CREATE TABLE public.onboarding_question_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  key text NOT NULL DEFAULT 'default' CHECK (key ~ '^[a-z0-9][a-z0-9-]{0,62}$'),
  config jsonb NOT NULL CHECK (
    jsonb_typeof(config) = 'object'
    AND jsonb_typeof(config -> 'questions') = 'array'
    AND jsonb_array_length(config -> 'questions') BETWEEN 1 AND 40
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT onboarding_question_sets_tenant_key_key UNIQUE (tenant_id, key),
  CONSTRAINT onboarding_question_sets_id_tenant_key UNIQUE (id, tenant_id)
);

COMMENT ON TABLE public.onboarding_question_sets IS
  'Onboarding chat questions and tone per org: config = {intro, tone, questions: [{key, section, text, hint}]}. Edit the row to change the chat.';

CREATE TABLE public.onboarding_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.clients (id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads (id) ON DELETE CASCADE,
  question_set_id uuid NOT NULL,
  token_hash text NOT NULL CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  answers jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(answers) = 'object'),
  turns integer NOT NULL DEFAULT 0 CHECK (turns >= 0),
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '30 days',
  completed_at timestamptz,
  work_item_id uuid,
  CONSTRAINT onboarding_links_one_target CHECK ((client_id IS NULL) <> (lead_id IS NULL)),
  CONSTRAINT onboarding_links_tenant_token_key UNIQUE (tenant_id, token_hash),
  CONSTRAINT onboarding_links_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT onboarding_links_question_set_fkey FOREIGN KEY (question_set_id, tenant_id)
    REFERENCES public.onboarding_question_sets (id, tenant_id) ON DELETE RESTRICT
);

-- The visitor holds only the token: this index finds its link.
CREATE UNIQUE INDEX onboarding_links_token_hash_idx ON public.onboarding_links (token_hash);
CREATE INDEX onboarding_links_client_idx ON public.onboarding_links (tenant_id, client_id);
CREATE INDEX onboarding_links_lead_idx ON public.onboarding_links (tenant_id, lead_id);

COMMENT ON TABLE public.onboarding_links IS
  'One onboarding chat invitation for a client or lead. answers = {question key: answer}; the token itself is never stored.';

CREATE TABLE public.onboarding_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id uuid NOT NULL,
  link_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('visitor', 'lilo')),
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 6000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT onboarding_messages_link_fkey FOREIGN KEY (link_id, tenant_id)
    REFERENCES public.onboarding_links (id, tenant_id) ON DELETE CASCADE
);

CREATE INDEX onboarding_messages_link_idx ON public.onboarding_messages (tenant_id, link_id, id);

ALTER TABLE public.onboarding_question_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.onboarding_question_sets, public.onboarding_links, public.onboarding_messages
  FROM anon, authenticated;

-- Records the visitor's message for the link whose token hashes to p_token_hash, when the link is
-- open, unexpired and under p_max_turns. Returns {status: ok|not_found|expired|done|turn_limit,
-- link_id, tenant_id}. The link row is locked, so two tabs cannot pass the limit together.
CREATE OR REPLACE FUNCTION public.onboarding_claim_turn(
  p_token_hash text,
  p_content text,
  p_max_turns integer
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_link public.onboarding_links%ROWTYPE;
BEGIN
  SELECT * INTO v_link FROM public.onboarding_links WHERE token_hash = p_token_hash FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;
  IF v_link.status = 'done' THEN
    RETURN jsonb_build_object('status', 'done', 'link_id', v_link.id, 'tenant_id', v_link.tenant_id);
  END IF;
  IF v_link.expires_at < now() THEN
    RETURN jsonb_build_object('status', 'expired');
  END IF;
  IF v_link.turns >= p_max_turns THEN
    RETURN jsonb_build_object('status', 'turn_limit', 'link_id', v_link.id, 'tenant_id', v_link.tenant_id);
  END IF;

  UPDATE public.onboarding_links SET turns = turns + 1 WHERE id = v_link.id;
  INSERT INTO public.onboarding_messages (tenant_id, link_id, role, content)
  VALUES (v_link.tenant_id, v_link.id, 'visitor', p_content);
  RETURN jsonb_build_object('status', 'ok', 'link_id', v_link.id, 'tenant_id', v_link.tenant_id);
END;
$$;

REVOKE ALL ON FUNCTION public.onboarding_claim_turn(text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.onboarding_claim_turn(text, text, integer) TO service_role;

-- The default questions (approved by David, 22.12): the 5 brief questions, then the business,
-- the owner and the 10x questions. Seeded only for orgs that exist here.
INSERT INTO public.onboarding_question_sets (tenant_id, key, config)
SELECT t.id, 'default', $json$
{
  "intro": "היי, אני לילו 👋 אני אשאל אותך כמה שאלות על העסק, אחת בכל פעם, כדי שנבנה לך בריף ותוכנית שיווק. אין תשובות נכונות או לא נכונות, ואם משהו לא ברור אני כאן לעזור. מוכנים?",
  "tone": "את מאבחנת כמו יועצת עסקית: שואלת שאלות רכות ולא קשות, בגובה העיניים, ומוציאה כמה שיותר מידע בעדינות. כשהתשובה קצרה או כללית, שאלי שאלת המשך אחת שמעמיקה. כשבעל העסק נתקע או לא יודע (למשל איך לחשב תקציב שיווק), הסבירי בקצרה איך בדרך כלל מחליטים וכווני אותו לתשובה, ותמיד הציעי: 'אם אתה צריך עזרה, אני אעזור לך'.",
  "questions": [
    {"key": "pain", "section": "בריף", "text": "איזו בעיה מרכזית אתה פותר עבור הלקוחות שלך?", "hint": "הכאב, האתגר או החסם שמנע מהלקוח עד היום להגיע למטרה שלו, ואיך השירות מסיר אותו בצורה פשוטה וברורה."},
    {"key": "early_results", "section": "בריף", "text": "אילו תוצאות מוחשיות הלקוח מקבל כבר בשלבים הראשונים?", "hint": "מה הוא מקבל במציאות, במספרים, בתחושות או בביצועים. לא רק 'שיפור', אלא תוצאות שאפשר למדוד, לראות ולהרגיש."},
    {"key": "competitors_market", "section": "בריף", "text": "מה רוב המתחרים עושים היום בתחום?", "hint": "איך השוק נראה, מה הגישה הסטנדרטית שכולם מציעים, ומה החסרונות או המגבלות שלה."},
    {"key": "differentiator", "section": "בריף", "text": "מה מבדל אותך והופך את הפתרון שלך לייחודי?", "hint": "היתרון הבלעדי: ידע, ניסיון, שיטה, טכנולוגיה, תהליך או שילוב נדיר של יכולות שמבטיח ללקוח תוצאות טובות יותר."},
    {"key": "end_result", "section": "בריף", "text": "מהי התוצאה הסופית שהלקוח מקבל בסוף התהליך?", "hint": "איך החיים או העסק שלו נראים אחרי שעבד איתך, מה ירגיש, מה ישתנה, ואיך נראית נקודת היעד."},
    {"key": "offering", "section": "העסק", "text": "מה אתה מוכר, ומה הכי רווחי מבין המוצרים או השירותים?", "hint": "רשימת המוצרים או השירותים, ואיזה מהם משאיר הכי הרבה כסף."},
    {"key": "revenue", "section": "העסק", "text": "מה המחזור היום, ומה היעד שלך?", "hint": "מחזור חודשי או שנתי בערך, ולאן אתה רוצה להגיע ובתוך כמה זמן. מספר משוער מספיק."},
    {"key": "lead_sources", "section": "העסק", "text": "מאיפה מגיעים אליך לקוחות היום, וכמה מהפניות נסגרות?", "hint": "המלצות, פייסבוק, גוגל, אתר, שיתופי פעולה וכו', ובערך כמה פניות בחודש וכמה מהן הופכות ללקוחות."},
    {"key": "competitors", "section": "העסק", "text": "מי 2-3 המתחרים העיקריים שלך, ובמה הם טובים?", "hint": "שמות, ומה הם עושים טוב ממך או שונה ממך."},
    {"key": "marketing_budget", "section": "העסק", "text": "מה תקציב השיווק שלך היום, או כמה אתה מוכן להשקיע?", "hint": "אם קשה לחשב: מקובל אחוז מהמחזור (בדרך כלל 5%-10%), או עלות ללקוח חדש כפול מספר הלקוחות שרוצים בחודש."},
    {"key": "workday", "section": "בעל העסק", "text": "איך נראה יום עבודה רגיל שלך?", "hint": "על מה הולך רוב הזמן: עבודה עם לקוחות, מכירות, ניהול, אדמיניסטרציה."},
    {"key": "hardest", "section": "בעל העסק", "text": "מה הכי קשה לך היום בעסק?", "hint": "הדבר שהכי מעייף, תוקע או לוקח הכי הרבה אנרגיה."},
    {"key": "team", "section": "בעל העסק", "text": "מי עובד איתך? ספר לי על הצוות.", "hint": "עובדים, פרילנסרים, ספקים, ומי אחראי על מה. אם אתה לבד, גם זו תשובה."},
    {"key": "x10_only_you", "section": "פי 10", "text": "מה רק אתה יודע לעשות בעסק, וממה היית מוותר מחר בבוקר?", "hint": "מה הכי חשוב שיישאר אצלך, ומה היית שמח להעביר למישהו אחר או להפסיק."},
    {"key": "x10_customers", "section": "פי 10", "text": "אילו לקוחות הכי כדאי לך, ועם מי עדיף להפסיק לעבוד?", "hint": "הלקוחות הרווחיים והנעימים, מול אלה שגוזלים זמן ומשאירים מעט."},
    {"key": "x10_vision", "section": "פי 10", "text": "איך העסק נראה פי 10 בעוד 3 שנים, ומה צריך להפסיק לעשות כדי להגיע לשם?", "hint": "תמונה חופשית: גודל, צוות, לקוחות, איך נראה היום שלך, ומה מפריע לזה היום."}
  ]
}
$json$::jsonb
FROM public.tenants t
WHERE t.id IN ('2dcdaac6-41bf-42cc-86bf-9a0b4b2e6019', 'bbbbbbbb-0000-0000-0000-000000000001')
ON CONFLICT (tenant_id, key) DO NOTHING;

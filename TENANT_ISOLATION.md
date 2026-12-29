# Tenant Isolation - מסמך אבטחה

## סקירה כללית

המערכת מיושמת כ-SaaS multi-tenant עם בידוד מלא בין ארגונים.

## ארכיטקטורה

### 1. Tenant Context

- משתמש יכול להיות חבר בכמה ארגונים (שורה לכל ארגון ב-`tenant_users`), ופועל בכל רגע בארגון פעיל אחד (`user_active_tenant`)
- הגישה לארגון באה משורת `tenant_users` עצמה. חבר שהושבת או נמחק מארגון יוצא מ-`tenant_users` ומ-`user_roles` של הארגון, ונרשם ב-`tenant_inactive_members` (`inactive` או `deleted`). חברי הארגון קוראים את הטבלה ואת השם והסטטוס שלו דרך `tenant_departed_members`, כך שההיסטוריה ממשיכה להציג את שמו, אבל לא את שאר הפרופיל. רק הפונקציות `offboard_tenant_member` ו-`reactivate_tenant_member` (service role) כותבות בה. השבתה, הפעלה מחדש ומחיקה (`set-user-active`, `delete-user`) פועלות על ארגון אחד, ומותרות רק למי שמדורג מעל המשתמש בארגון הזה: super admin שפועל בארגון מעל כולם חוץ מ-super admin אחר, בעלים של ארגון אב מעל כל המשתמשים בתתי-הארגונים שלו, ובעלים מעל כל המשתמשים בארגון שלו חוץ מבעלים אחר. החברות בארגונים אחרים לא משתנה, והחשבון עצמו (התחברות, סשנים, מחיקה) נפגע רק כשזה היה הארגון האחרון של המשתמש. פעולה על החשבון כולו, כמו איפוס סיסמה, דורשת דירוג מעליו בכל ארגון שהוא חבר בו. אף אחד לא פועל על super admin, ואת הבעלים האחרון לא מוציאים. הכלל כתוב פעמיים וחייב להישאר זהה: `actor_may_manage_member` ב-SQL ו-`_shared/user-admin/member-rank.ts` ב-edge (`20261104100000_user_deactivate_keep_history.sql`)
- המערכת משתמשת ב-TenantProvider לניהול הארגון הנוכחי
- Super admins יכולים לצפות בכל הארגונים ולעבור לכל ארגון, אבל כותבים נתונים רק בארגון הפעיל שלהם

### 2. Row Level Security (RLS)

כל טבלה בעלת נתונים משותפת את המבנה הבא:

```sql
tenant_id uuid REFERENCES tenants(id)
```

#### RLS Policies

כל טבלה עם tenant_id חייבת להכיל מדיניות RLS:

```sql
CREATE POLICY "Users can view data in their tenant"
ON table_name
FOR SELECT
USING (
  tenant_id = get_user_tenant_id(auth.uid())
  OR is_super_admin(auth.uid())
);
```

### 3. פונקציות בסיס נתונים

#### get_user_tenant_id

מחזירה את ה-tenant הפעיל של המשתמש (`user_active_tenant`), ואם אין כזה את החברות הראשונה שלו ב-`tenant_users`.

#### get_effective_tenant_id

אותו כלל עבור המשתמש המחובר (`auth.uid()`).

מעבר tenant: משתמש כותב רק את השורה שלו ב-`user_active_tenant`, ורק ל-tenant שהוא חבר בו (`user_is_tenant_member`); super admin עובר לכל tenant. trigger על הטבלה אוכף את אותו כלל גם בכתיבה של service role, ושורה של super admin שאיבד את התפקיד ואינו חבר ב-tenant שלה נמחקת. שתי הפונקציות סומכות על הכלל הזה ואינן בודקות חברות בעצמן.

#### is_super_admin

בודקת אם המשתמש הוא super admin

### 4. טבלאות עם בידוד Tenant

הטבלאות הבאות **חייבות** להיות מסוננות לפי tenant_id:

- ✅ agencies
- ✅ clients
- ✅ leads
- ✅ campaigners
- ✅ sales_people
- ✅ suppliers
- ✅ tasks
- ✅ client_onboarding
- ✅ finance
- ✅ products
- ✅ automations
- ✅ time_entries
- ✅ import_history
- ✅ workshop_artifacts
- ✅ workshop_assets
- ✅ cursor_task_sessions
- ✅ tenant_inactive_members
- ✅ carmen_user_choices
- ✅ carmen_device_actions
- ✅ org_ai_keys: חברי הארגון קוראים, רק סופר אדמין כותב
- ✅ tenant_transcription_settings: חברי הארגון קוראים, רק בעלים כותבים
- ✅ recording_transcripts: קורא מי שרואה את ההקלטה עצמה, רק ה-service role כותב

### 5. טבלאות גלובליות (ללא tenant_id)

- user_roles - הרשאות משתמש
- tenant_users - חיבור משתמשים לארגונים
- tenants - רשימת ארגונים
- profiles - פרופילים (קישור ל-auth.users)

### 6. טננטים משותפים

סוכנות יכולה לעבוד על לקוח ששייך לטננט אחר. למשל, טבלאות אינטגרציה (GA, Facebook, Ahrefs) נוצרו תחת MarketingCaptain ומקושרות ללקוח של DMM. סוכנות יכולה גם לשתף ישויות עם טננט אחר דרך טבלאות `*_shared_tenants`. `create-org-for-client` ממלאת את `wordpress_sites_shared_tenants` ואת `social_pages_shared_tenants`. אוטומציות לא משותפות שם אלא מועתקות (`clone-entity-to-tenant`) לאוטומציה נפרדת ולא פעילה בטננט היעד, ושינויים במקור לא עוברים אליה. הטבלה `crm_tables_shared_tenants` לא קיימת ב-Production.

- **הכלל:** ישות של סוכנות משותפת, כמו דשבורד, טבלת אינטגרציה, אתר או עמוד, שייכת גם לטננט המשותף. דשבורד מציג את הטבלאות של הלקוח שלו גם כשהן תחת טננט אחר.
- **ביישום:** הגישה לדשבורד היא ההרשאה, כלומר share token פעיל או קריאה דרך RLS. אחריה קוראים את ישויות הלקוח לפי `client_id` של הדשבורד שאושר, בלי סינון לפי ה-`tenant_id` של הדשבורד. כל קריאה שבאה אחר כך, כמו חיבור או טוקן, מסוננת לפי ה-`tenant_id` של הישות שנמצאה. אף פעם לא משתמשים ב-`tenant_id` שהגיע בגוף הבקשה. `ga-event-users` עובד כך: הוא מוצא את טבלת ה-GA לפי הלקוח, ומעדיף את הטבלה של טננט הדשבורד. את החיבור הוא קורא לפי הטננט של הטבלה. `public-dashboard` מוצא את טבלאות הלקוח לפי `client_id`, אבל את חיבור ה-Search Console הוא בוחר מרשימת הטננטים של ה-SEO ולא מהטננט של הטבלה. זה פער ידוע.

## כללי אבטחה

CRM table listing requires a resolved caller tenant before reading own, shared-agency or foreign-client tables (`crm-tables/list-tables.ts`). If resolution fails, a missing `tenant_id` returns 400 and an explicit unresolved tenant returns 404; the membership-checked default-tenant fallback remains. Unexpected exceptions in the CRM table, record and field request handlers are logged on the server and return the generic response from `_shared/crm/http-error.ts`; explicit authentication and permission responses keep their own status and payload.

### ✅ דברים שחייבים להתקיים:

1. **כל שורה חדשה חייבת לכלול tenant_id**

   ```typescript
   await supabase.from('clients').insert({
     name: 'Client Name',
     tenant_id: userTenantId, // חובה!
     ...
   });
   ```

2. **כל query SELECT חייב לסנן לפי tenant_id** (למעט super admins, וישויות של טננט משותף, ראו סעיף 6)

   ```typescript
   const { data } = await supabase
     .from("clients")
     .select("*")
     .eq("tenant_id", currentTenantId); // RLS יוסיף גם סינון
   ```

3. **ארגון חדש מתחיל ריק**
   - אין העתקת נתונים מארגון אחר
   - כל ה-IDs חדשים
   - אין גישה לנתוני ארגונים אחרים

### ❌ דברים אסורים:

1. **לעולם אל תעקוף RLS policies** באמצעות service role key מהצד לקוח
2. **אל תשתמש ב-localStorage לאימות** - רק לשמירת העדפות UI
3. **אל תסמוך על auth.uid() בלבד** - תמיד השתמש גם ב-tenant_id
4. **אל תאפשר queries ללא סינון tenant_id** (למעט טבלאות גלובליות, וישויות של טננט משותף אחרי הרשאת הדשבורד, ראו סעיף 6)

## בדיקת אבטחה

### כיצד לוודא בידוד נכון:

הבדיקה `supabase/tests/tenant_isolation_rls.sql` רצה ב-CI בכל PR: משתמש של ארגון אחד לא רואה אף שורה של ארגון אחר באף טבלה עם `tenant_id`, ואף policy על טבלה כזו לא פתוחה לכל משתמש (`true`). טבלה שארגון אחר רשאי לקרוא בכוונה נכנסת ל-`qa_cross_tenant_allowed` בבדיקה, עם הסיבה.

פונקציות השרת קוראות עם service role, שעוקף RLS. לכן `scripts/check-tenant-scope.ts` (ב-`pnpm test:guards`) נכשל על קריאה חדשה מטבלת ארגון בלי סינון `tenant_id`, או עם רשימת ארגונים (`.in("tenant_id", …)`), אלא אם בשורה שמעליה כתוב `// tenant-scope: <סיבה>`. הקריאות שקדמו לבדיקה נספרות לכל קובץ ב-`scripts/tenant-scope-baseline.json`, והמספר רק יורד.

כלי כרמן (`run-ai-agent/tool-execution/execute.ts`) מקבלים לקוח מסונן, `tenant-guard.ts`, ולא את לקוח ה-service role עצמו. כל קריאה, עדכון ומחיקה מטבלת ארגון מצטמצמים לארגון של הקורא, ולשורות של ארגון שותף רק בסוכנות או בלקוח שהוא שיתף (`agency_tenant_access`). כתיבה של שורה לארגון אחר נדחית לפני שהיא נשלחת. רשימת הטבלאות, `tenant-tables.generated.ts`, נוצרת מ-`database.types.ts` (`scripts/gen-types.sh`), ו-`test:guards` נכשל כשהיא לא מעודכנת. שורות גלובליות (`tenant_id` ריק) פתוחות לקריאה רק ב-`ai_skills` וב-`agent_tools`. משתנה הסביבה `CARMEN_TENANT_GUARD=off` מכבה את השומר בחירום. קריאות `.rpc` לא עוברות דרכו.

1. **הפעל את ה-linter**:

   ```bash
   supabase db lint
   ```

2. **בדוק RLS policies**:

   ```sql
   SELECT schemaname, tablename, policyname
   FROM pg_policies
   WHERE tablename NOT IN ('user_roles', 'tenant_users', 'profiles', 'tenants');
   ```

3. **בדוק שכל הטבלאות עם tenant_id מסוננות**:
   ```sql
   SELECT table_name
   FROM information_schema.columns
   WHERE column_name = 'tenant_id'
   AND table_schema = 'public';
   ```

## יצירת ארגון חדש

כשיוצרים ארגון חדש:

1. נוצר record ב-`tenants` table
2. נוצר invitation token לבעלים
3. הבעלים מתווסף ל-`tenant_users`
4. הארגון החדש ריק לגמרי - אין בו לקוחות, קמפיינרים, וכו'
5. הבעלים יכול להזמין משתמשים נוספים לארגון

## Super Admin

Super admin יכול:

- ✅ לצפות בכל הארגונים
- ✅ ליצור ארגונים חדשים
- ✅ לנהל משתמשים
- ❌ **לא יכול לשנות נתונים בין ארגונים** (RLS מונע): קורא בכל הארגונים, וכותב רק בארגון שהוא פועל בו (`get_user_tenant_id`). כדי לעבוד בארגון אחר הוא עובר אליו.

כלל לפוליסות: ענף `or is_super_admin(...)` מותר רק בקריאה (SELECT). בפוליסת INSERT, UPDATE או DELETE ה-super admin נבדק רק יחד עם הארגון הפעיל, ופוליסת FOR ALL עם ענף כזה מתפצלת ל-`<table>_select` (ארגון או super admin) ול-`<table>_write` (ארגון בלבד).

חריג יחיד: `tenant_templates` ו-`terminology_presets` הם קטלוגים גלובליים שמהם נבנים ארגונים חדשים, ולא נתונים של ארגון אחד, ולכן super admin כותב בהם בכל ארגון (`20261102113700_rls_super_admin_acting_tenant.sql`).

## תחזוקה שוטפת

### כשמוסיפים טבלה חדשה:

1. **הוסף עמודת tenant_id**:

   ```sql
   ALTER TABLE new_table ADD COLUMN tenant_id uuid REFERENCES tenants(id);
   ```

2. **הוסף RLS policies**:

   ```sql
   ALTER TABLE new_table ENABLE ROW LEVEL SECURITY;

   CREATE POLICY "Users can view in their tenant"
   ON new_table FOR SELECT
   USING (tenant_id = get_user_tenant_id(auth.uid()) OR is_super_admin(auth.uid()));
   ```

3. **עדכן את המסמך הזה** ✓

## סיכום

המערכת מיושמת עם **בידוד מלא** בין ארגונים:

- כל נתון משויך לארגון ספציפי
- RLS מבטיח שמשתמשים רואים רק את הנתונים של הארגון שלהם
- ארגון חדש מתחיל תמיד ריק
- אין דליפת נתונים בין ארגונים

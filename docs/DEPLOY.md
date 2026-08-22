# 🚀 מדריך פריסה לענן (חינם) — "איפה דפי בתנועה"

פריסה מלאה ב-**0 ₪** בארבעה שירותים חינמיים:

| רכיב | שירות | תפקיד |
|------|--------|-------|
| PostgreSQL | **Neon** | רג'יסטרי (users, defibrillators, admins, hikers) |
| MongoDB | **Atlas M0** | incidents, telemetry, CMS, settings |
| Backend (Express) | **Render** | API + JWT + Socket.IO |
| Frontend (Next.js) | **Vercel** | 3 אפליקציות (אדמין/מתנדב/מטייל) |

**סדר העבודה חשוב:** קודם מסדי הנתונים → אחר כך ה-backend → בסוף ה-frontend. כל שלב צריך את הכתובת של הקודם.

---

## שלב 0 — בדיקה מקומית + GitHub

לפני העלאה, ודאו ששתי הבניות עוברות (זה בדיוק מה ש-Render ו-Vercel יריצו):

```bash
cd backend  && npm install && npm run build   # חייב לסיים ללא שגיאות tsc
cd ../frontend && npm install && npm run build # חייב "Compiled successfully"
```

העלאה ל-GitHub (כל שותף לחשבון שלו):

```bash
cd "/Users/zohar/Desktop/web finale project"
git init
git add .
git commit -m "פרויקט איפה דפי בתנועה — גרסה ראשונה"
git branch -M main
git remote add origin https://github.com/<USER>/wheres-defi.git
git push -u origin main
```

> ה-`.gitignore` בשורש כבר מונע העלאת `node_modules`, `.env`, ותיקיות build. **ודאו שקובצי `.env` לא עלו** (הם מכילים סודות).

---

## שלב 1 — PostgreSQL ב-Neon

1. היכנסו ל-[neon.tech](https://neon.tech) → הרשמה חינם → **Create Project** (שם: `wheresdefi`, region קרוב, למשל Europe).
2. העתיקו את ה-**Connection string** (נראה כך):
   `postgresql://user:pass@ep-xxx.eu-central-1.aws.neon.tech/wheresdefi?sslmode=require`
3. שמרו אותו בצד — זה ה-`PG_CONNECTION_STRING`.

> `sslmode=require` בסוף חובה — `pg` יזהה אותו ויתחבר ב-SSL אוטומטית.

---

## שלב 2 — MongoDB ב-Atlas

1. היכנסו ל-[mongodb.com/atlas](https://www.mongodb.com/atlas) → הרשמה → **Build a Database** → בחרו **M0 (Free)**.
2. **Database Access** → צרו משתמש+סיסמה (שמרו אותם).
3. **Network Access** → **Add IP** → `0.0.0.0/0` (מאפשר גישה מ-Render).
4. **Connect** → **Drivers** → העתיקו את ה-URI:
   `mongodb+srv://user:pass@cluster0.xxx.mongodb.net/?retryWrites=true&w=majority`
5. שמרו — זה ה-`MONGO_URI`. (ה-`MONGO_DB` יישאר `wheresdefi`.)

---

## שלב 3 — זריעת הנתונים לענן (מהמחשב שלכם)

מריצים את הסקריפטים הקיימים פעם אחת, כשהם מכוונים למסדים בענן:

```bash
cd backend
PG_CONNECTION_STRING='<neon-string>' \
MONGO_URI='<atlas-uri>' \
MONGO_DB='wheresdefi' \
npm run schema        # יוצר טבלאות + אינדקסים ב-Neon

PG_CONNECTION_STRING='<neon-string>' \
MONGO_URI='<atlas-uri>' \
MONGO_DB='wheresdefi' \
npm run seed          # ~50 דפיברילטורים + אדמין micha + דפי שיווק
```

> אם `npm run schema` נכשל עם שגיאת SSL — הוסיפו `ssl: { rejectUnauthorized: false }` ל-`new Pool({...})` ב-`src/db/postgres.ts`.

---

## שלב 4 — Backend ב-Render

1. [render.com](https://render.com) → הרשמה → **New** → **Web Service** → חברו את ה-repo מ-GitHub.
2. הגדרות:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
3. **Environment** → הוסיפו את המשתנים:

   | Key | Value |
   |-----|-------|
   | `PG_CONNECTION_STRING` | ה-string מ-Neon |
   | `MONGO_URI` | ה-URI מ-Atlas |
   | `MONGO_DB` | `wheresdefi` |
   | `JWT_ACCESS_SECRET` | מחרוזת אקראית ארוכה |
   | `JWT_REFRESH_SECRET` | מחרוזת אקראית **אחרת** |
   | `ADMIN_USERNAME` | `micha` |
   | `ADMIN_PASSWORD` | `1234` |
   | `ORS_API_KEY` | מפתח מ-openrouteservice.org (אופציונלי) |
   | `COOKIE_CROSS_SITE` | `true` ⚠️ **חובה בענן** |
   | `FRONTEND_ORIGINS` | ימולא בשלב 5 (אחרי שיהיו כתובות Vercel) |

4. **Create** → המתינו לבנייה. תקבלו כתובת כמו `https://wheres-defi.onrender.com` — שמרו אותה.
5. בדיקה: פתחו `https://<render-url>/api/health` → אמור להחזיר `{"ok":true}`.

> ⚠️ **Render Free נרדם אחרי 15 דקות.** לפני ההגנה — פתחו את `/api/health` כדי "לחמם", או הגדירו ping כל 10 דקות ב-[cron-job.org](https://cron-job.org).

---

## שלב 5 — Frontend ב-Vercel (3 אפליקציות)

יוצרים **3 פרויקטים נפרדים** מאותו repo — כל אחד עם תפקיד אחר. כולם חינם.

לכל פרויקט: [vercel.com](https://vercel.com) → **Add New Project** → בחרו את ה-repo → הגדרות:
- **Root Directory:** `frontend`
- **Environment Variables:**

  | Key | Value |
  |-----|-------|
  | `NEXT_PUBLIC_API_BASE` | כתובת ה-Render מ-שלב 4 |
  | `NEXT_PUBLIC_APP_ROLE` | ⬅️ שונה לכל פרויקט (ראו למטה) |

| פרויקט | `NEXT_PUBLIC_APP_ROLE` | מה הוא מציג |
|--------|------------------------|-------------|
| `wheres-defi` (ראשי) | `admin` | בית + מצוקה + רישום + אדמין |
| `wheres-defi-volunteer` | `volunteer` | אפליקציית מתנדב |
| `wheres-defi-hiker` | `hiker` | אפליקציית מטייל |

לחצו **Deploy** בכל אחד. תקבלו 3 כתובות, למשל:
`https://wheres-defi.vercel.app` · `...-volunteer.vercel.app` · `...-hiker.vercel.app`

---

## שלב 6 — חיבור סופי (CORS)

עכשיו שיש כתובות Vercel, חוזרים ל-**Render → Environment** ומעדכנים:

```
FRONTEND_ORIGINS = https://wheres-defi.vercel.app,https://wheres-defi-volunteer.vercel.app,https://wheres-defi-hiker.vercel.app
```

Render יעשה redeploy אוטומטי. בלי זה — הדפדפן יחסום את הבקשות (CORS).

---

## שלב 7 — בדיקת קצה-לקצה בענן

1. פתחו את הכתובת הראשית → דף הבית נטען בעברית.
2. **קריאת מצוקה** → לחצו על המפה → **הזעק אירוע** → מתנדב + מסלול מופיעים.
3. **אדמין** → התחברות `micha / 1234` → הטאבים נטענים (מוכיח JWT + refresh cross-site עובד).
4. פתחו את אפליקציית המתנדב (הכתובת השנייה) → "הפעל" → הזעיקו אירוע → ההתראה קופצת.

---

## מה כבר טופל בקוד לקראת הענן
- **refresh cookie תלוי-סביבה** (`config.cookie.crossSite`): מקומית `lax`, בענן `SameSite=None; Secure`.
- **בניות עוברות** — `tsc` ב-backend ו-`next build` ב-frontend ללא שגיאות.

## מגבלה ידועה לשקף (Known Bug)
ה-refresh cookie הוא cross-site (Vercel↔Render). דפדפנים עם חסימת third-party cookies (Safari, Chrome עתידי) עלולים לא לשמור אותו → ההזדהות עדיין עובדת למשך ה-session (access token בזיכרון), אבל רענון דף ידרוש התחברות מחדש. פתרון עתידי: proxy דרך Vercel rewrites כדי שהכל יהיה same-origin.

---

## עדכון כתובות
לאחר הפריסה, עדכנו את כתובת הענן ב-[`README.md`](../README.md) (סעיף "כתובת בענן") וב-[`docs/slide.md`](slide.md) (דף 1).

---

## עדכון תוכן דפי השיווק בענן (בלי לאפס נתונים)

`npm run seed` מריץ `TRUNCATE` על Postgres — **אסור** להריץ אותו מול הענן אחרי שיש שם נרשמים.
לעדכון התוכן בלבד:

```bash
cd backend
MONGO_URI='<atlas-uri>' MONGO_DB=wheresdefi npm run marketing
```

הסקריפט נוגע באוסף `marketing_pages` בלבד. מקור התוכן: `src/data/marketingPages.ts`.

> **⚠️ קלאסטר Atlas חינמי מושהה אחרי 30 יום חוסר פעילות** — ואז ה-DNS שלו מפסיק להיפתר
> והבקאנד מקבל `querySrv ENOTFOUND`. הפעלה: Atlas → Project → Cluster0 → **Resume**.
> כדי למנוע: הריצו `bash warm-up.sh` פעם בשבוע — כל פנייה מאפסת את שעון חוסר-הפעילות.

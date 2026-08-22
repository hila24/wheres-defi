# 🗺️ מפת הקוד — "איפה דפי בתנועה"

איפה כל דבר יושב, מי קורא למי, ולמה זה בנוי כך. מסודר לפי הדרך שבה בקשה עוברת במערכת —
מלחיצה על המפה ועד להתראה שמצלצלת בטלפון של המתנדב.

> **בקצרה:** 2 שרתים · 2 מסדי נתונים · 3 אפליקציות מאותו קוד ·
> backend 1,426 שורות ב-22 קבצים · frontend 2,777 שורות ב-21 קבצים.

---

## 1. מבט על — שני שרתים, שני מסדים

זו לא אפליקציה אחת אלא שתיים שמדברות ב-HTTP.

| רכיב | פורט | תפקיד |
|------|------|--------|
| **Express + TypeScript** | 4000 | כל ההיגיון: REST, geo-fencing, בחירת מתנדב, ניתוב, JWT, Socket.IO |
| **Next.js 14 + Tailwind** | 3000 / 3001 / 3002 | אותו קוד בשלוש הרצות; `NEXT_PUBLIC_APP_ROLE` קובע את התפקיד |
| **PostgreSQL** | 5432 | רג'יסטרי: `admins`, `users`, `defibrillators`, `hikers` |
| **MongoDB** | 27017 | מסמכים: `incidents`, `telemetry`, `marketing_pages`, `settings` |

**למה שני סוגי מסדים ולא אחד?**
הדפיברילטורים נשאלים בשאילתת טווח על קואורדינטות אלפי פעמים — זה בדיוק מה ש-Postgres
עם אינדקס מורכב עושה טוב. אירוע מצוקה, לעומת זאת, נושא כל פעם שדות אחרים (מטייל, מקור,
ערוצי התראה) — ומסמך Mongo לא דורש מיגרציה לכל שדה חדש.

---

## 2. מפת התיקיות

המספרים = שורות קוד, כדי שיהיה מושג מה גדול ומה זניח.

### `backend/src`

```
index.ts             65   עליית השרת + רישום 7 routers
config.ts            48   קריאת .env במקום אחד
realtime.ts          22   עוטף Socket.IO (initRealtime, emit)
seed.ts             180   זריעת ההדגמה
benchmark.ts         48   EXPLAIN ANALYZE (בונוס 2)

db/
  postgres.ts        21   pool + query()
  mongo.ts           31   חיבור + שמות האוספים
  schema.ts          89   DDL + אינדקסים

middleware/
  auth.ts            28   requireAdmin

routes/                   ← מקבלים בקשה, מאמתים קלט
  auth.ts            76
  register.ts        75
  devices.ts         74
  incidents.ts       47
  hikers.ts         145
  marketing.ts       33
  simulator.ts       61

services/                 ← כאן ההיגיון האמיתי
  geo.ts             54   haversineMeters, boundingBox, pointAlongPath
  geofencing.ts     108   השאילתה המרכזית
  routing.ts         73   ORS + נפילה לקו ישר
  incident.ts        69   תזמור האירוע
  deadReckoning.ts   55   הערכת מיקום (בונוס 1)
  settings.ts        24   רדיוס ברירת מחדל
```

### `frontend`

```
app/
  layout.tsx          27   RTL + טעינת הגופנים
  page.tsx           110   דף הבית
  distress/          125   מפת המוקד
  register/          345   הרשמה למיזם
  admin/             254   חמישה טאבים
  volunteer/         355   אפליקציית מתנדב
  hiker/             307   אפליקציית מטייל
  marketing/[slug]/  469   ארבעה דפי שיווק

components/
  DistressMap.tsx    108   מפת האירוע החי
  NavMap.tsx          50   ניווט בסגנון Waze
  HikerMap.tsx        55
  TrackPicker.tsx     31   סימון מסלול בלחיצות
  NavBar.tsx          22   תפריט לפי תפקיד
  LoraDiagram.tsx     60   תרשים שני המסלולים
  AlertScene.tsx     108   איורי דפי השיווק
  DeviceScene.tsx     82
  FleetHealthScene    68
  HikerScene.tsx      96

lib/
  api.ts              17   API_BASE + api()
  adminAuth.ts        53   token בזיכרון + authFetch
  role.ts             35   שלושת התפקידים
```

---

## 3. ה-Backend בשלוש שכבות

זו הסיבה שאותה לוגיקה משרתת גם לחיצה על המפה וגם כפתור SOS, בלי שורת קוד מוכפלת.

**שכבה 1 — `routes/` מקבלת בקשות.**
כל router עושה מעט מאוד בכוונה: מפענח גוף, בודק קלט, מחזיר 400 אם לא תקין, קורא ל-service.
`incidents.ts` הוא 47 שורות בלבד כי כל העבודה קורית שכבה מתחת.

**שכבה 2 — `services/` מחזיקה את ההיגיון.**
- `geofencing.ts` — בונה תיבה חוסמת (bounding box) סביב הזירה, שולף רק מה שבתוכה בעזרת
  האינדקס, מחשב מרחק Haversine מדויק, ומסנן **פעמיים**: גם לפי הרדיוס הכללי של המוקד,
  וגם לפי הרדיוס האישי שכל מתנדב הגדיר (`alert_radius_m`; `NULL` = ללא הגבלה אישית).
- `incident.ts` — המתזמר. לא מחשב כלום בעצמו, אלא קורא לשאר השירותים בסדר הנכון.

**שכבה 3 — `db/` נוגעת במסדים.**
`postgres.ts` חושף `query()` אחד עם pool. `mongo.ts` מרכז את שמות האוספים באובייקט אחד
כדי שטעות כתיב לא תיצור אוסף חדש בשקט. `schema.ts` מריץ DDL עם `IF NOT EXISTS`, כך שאפשר
להריץ אותו שוב בבטחה.

---

## 4. כל ה-API במקום אחד

🔒 = דורש access token של אדמין (עובר דרך `requireAdmin`).

| | נתיב | למה זה שם |
|---|------|-----------|
| `POST` | `/api/auth/login` | מחזיר access token + מגדיר refresh cookie |
| `POST` | `/api/auth/refresh` | מנפיק access חדש מה-cookie |
| `POST` | `/api/auth/logout` | מנקה את ה-cookie |
| `POST` | `/api/register` | הרשמת מתנדב — כולל מסלול ורדיוס אישי |
| `GET` | `/api/devices` | כל הדפיברילטורים למפה |
| `PUT` | `/api/devices/:id/alert-radius` | שינוי הרדיוס האישי מהאפליקציה |
| `GET` | `/api/devices/users` 🔒 | רשימת הנרשמים לטאב האדמין |
| `PATCH` | `/api/devices/:id` 🔒 | עריכת מכשיר |
| `DELETE` | `/api/devices/user/:id` 🔒 | מחיקת נרשם |
| `POST` | **`/api/incidents`** | הזעקת אירוע — לחיצה על המפה |
| `GET` | `/api/incidents` | 50 האירועים האחרונים |
| `POST` | `/api/incidents/:id/ack` | "אני בדרך" של המתנדב |
| `POST` | `/api/hikers/register` | הרשמת מטייל |
| `PATCH` | `/api/hikers/:id/track` | סימון מסלול הטיול |
| `POST` | `/api/hikers/:id/start` | יציאה לדרך — מאתחל את שעת ההתחלה |
| `POST` | `/api/hikers/:id/checkin` | צ׳ק-אין עם מיקום |
| `POST` | **`/api/hikers/:id/sos`** | SOS — המקור השני לאירוע |
| `GET` | `/api/marketing/:slug` | תוכן דף שיווק מ-Mongo |
| `PUT` | `/api/marketing/:slug` 🔒 | עריכת הדף — זה ה-CMS |
| `GET` | `/api/simulator/settings` | רדיוס ברירת המחדל |
| `PUT` | `/api/simulator/settings` 🔒 | שינוי הרדיוס הגלובלי |
| `POST` | `/api/simulator/telemetry` | הזרקת "ציוץ" LoRa עם מצב סוללה |

---

## 5. הזרימה המרכזית — מלחיצה עד צלצול

**אם תזכרי דבר אחד מהפרויקט, שיהיה זה.** שני מקורות שונים נכנסים לאותה פונקציה,
`createIncident()`, ויוצאים לשלושה יעדים.

```
:3000 לחיצה על המפה              :3002 כפתור SOS
POST /api/incidents              POST /api/hikers/:id/sos
        │                                │
        └────────────┬───────────────────┘
                     ▼
        backend :4000 · services/incident.ts
        createIncident()  ← שירות אחד לשני המקורות
                     │
     ┌───────────┬───┴────────┬──────────────┐
     ▼           ▼            ▼              ▼
 Postgres    ORS         Mongo          Socket.IO
geo-fencing  מסלול     שמירת אירוע    incident:new
                     │
     ┌───────────────┼───────────────┐
     ▼               ▼               ▼
 :3001 מתנדב     :3000 מוקד     :3000 אדמין
התראה → ניווט   האירוע על המפה   טאב אזעקות
```

### מה קורה בכל שלב, בקוד

1. **geo-fencing** — שולפים את המתנדבים ברדיוס, ממויינים לפי מרחק. התיבה החוסמת
   מצמצמת קודם עם האינדקס, ורק אז מחשבים מרחק אמיתי.
   → `services/geofencing.ts` · `findNearby()`
2. **בחירת המתנדב** — הראשון ברשימה, כלומר הקרוב ביותר. שורה אחת: `nearby[0] ?? null`.
   → `services/incident.ts`
3. **מסלול הגעה** — מהמיקום המשוער של המתנדב אל הזירה, בשבילי אופניים. התשובה נושאת
   שדה `source` שאומר אם היא מ-ORS או קו ישר.
   → `services/routing.ts` · `getBikeRoute()`
4. **שמירה** — מסמך ב-Mongo: מיקום, רדיוס, כמה נמצאו, מי נבחר, המקור, `status: 'open'`.
   → `collections.incidents`
5. **התראה היברידית** — Push לטלפון של המתנדב, ובמקביל LoRa downlink (צפצוף והבהוב)
   אם למכשיר שלו יש לורה. שני הערוצים מדומים, לפי המפרט.
   → `services/incident.ts` · `alertChannels`
6. **שידור** — `emit('incident:new', payload)` מגיע בו-זמנית לכל מי שמחובר.
   → `realtime.ts` · מאזינים: `app/distress/page.tsx`, `app/admin/page.tsx`

---

## 6. Frontend — קוד אחד, שלושה תפקידים

הטריק כולו ב-`lib/role.ts`: משתנה סביבה קובע איזה תפקיד רץ, ו-`NEXT_DIST_DIR` נפרד
מונע מהבילדים לדרוס אחד את השני.

**🖥️ מוקד ואדמין (:3000)** — החלק היחיד שחושף הכל: דף הבית, דפי השיווק, ההרשמה,
מפת המצוקה ולוח הבקרה. האדמין מחולק לחמישה טאבים: **אזעקות** (מתעדכן בזמן אמת),
**CMS** לעריכת דפי השיווק, **נרשמים**, **מכשירים**, ו**סימולטור** להזרקת ציוצי LoRa.

**🚴 מתנדב (:3001)** — מכונת מצבים של ארבעה שלבים:
`idle` → `alert` → `navigating` → `arrived`, ובנוסף מצב **גיבוי LoRa** שמאפיר את אריחי
המפה כדי להמחיש שאין אינטרנט והמיקום הגיע ברדיו.

**🥾 מטייל (:3002)** — שני מסכים: `RegisterForm` להרשמה וסימון מסלול, ואז `Dashboard`
עם צ׳ק-אין וכפתור SOS. זה הצד של מי שעלול להזדקק לעזרה, ולא של מי שנקרא אליה.

**למה כל המפות נטענות ב-`dynamic()` עם `ssr:false`?**
כי Leaflet ניגש ל-`window`, שלא קיים בזמן רינדור בשרת. כל קומפוננטת מפה בפרויקט עוברת
דרך המנגנון הזה — וזה גם מה שמייצר את מסך "טוען מפה…".

---

## 7. איך האימות עובד

שני טוקנים, שני מקומות אחסון, סוד נפרד לכל אחד — ולא סתם.

**access token (15 דקות)** — חוזר בגוף התשובה ונשמר **בזיכרון בלבד**, במשתנה ב-`lib/adminAuth.ts`.
לא ב-`localStorage`, כי שם סקריפט זדוני (XSS) היה יכול לקרוא אותו. המחיר: רענון דף מאבד אותו.

**refresh token (7 ימים)** — ב-cookie עם `httpOnly`, כלומר JS בדפדפן **לא יכול** לקרוא אותו;
רק הדפדפן שולח. מוגבל ל-`path=/api/auth` כדי שלא ייצא לשום בקשה אחרת.
`sameSite` הוא `lax` מקומית ו-`none` בענן (לפי `COOKIE_CROSS_SITE`).

**התפר שמחבר** — כל בקשת אדמין עוברת ב-`authFetch()`. אם חזר 401, הוא קורא ל-`/refresh`
פעם אחת, מקבל access חדש ושולח את הבקשה שוב. בגלל זה טוקן של 15 דקות לא מפריע לאף אחד.

---

## 8. שני הבונוסים

**בונוס 1 — Dead-reckoning.**
מתנדב ששידר לפני שעה לא נמצא במקום שהמפה מראה. אם הוא סימן מסלול מראש, אפשר להעריך
איפה הוא *כנראה* נמצא: `מרחק = מהירות × זמן שחלף`, ואז מוצאים את הנקודה הזו לאורך המסלול.
שלוש שורות מהותיות ב-`services/deadReckoning.ts`, והפונקציה `pointAlongPath()` ב-`geo.ts`
עושה את ההליכה. על המפה זה מוצג כ**הילת אי-ודאות** שגדלה עם הזמן.

**בונוס 2 — אינדקס מרחבי.**
שאילתת ה-geo-fencing לא סורקת את הטבלה. היא קודם מגדירה תיבה
(`lat BETWEEN … AND lon BETWEEN …`) שהאינדקס המורכב `idx_defib_lat_lon` יודע לנצל,
ורק על מה שנשאר מחשבת Haversine.
`npm run bench` מריץ `EXPLAIN ANALYZE` פעמיים ומראה **Index Scan מול Seq Scan** —
צריך `npm run seed -- 500000` קודם, אחרת אין מספיק רשומות שההפרש ייראה.

---

## 9. איפה לחפש מה

הטבלה שכדאי לפתוח כשמשהו לא עובד, או כששואלים "איפה זה בקוד?".

| אם את מחפשת… | תפתחי |
|---------------|--------|
| מי המתנדב שנבחר ולמה | `backend/src/services/geofencing.ts` |
| הסדר שבו הכל קורה באירוע | `backend/src/services/incident.ts` |
| למה המסלול יצא קו ישר | `backend/src/services/routing.ts` — שדה `source` |
| הערכת מיקום בלי שידור | `backend/src/services/deadReckoning.ts` |
| טבלאות, עמודות ואינדקסים | `backend/src/db/schema.ts` |
| נתוני ההדגמה (50 מכשירים, אדמין) | `backend/src/seed.ts` |
| איזה endpoint קיים בכלל | `backend/src/index.ts` — שבעה routers |
| מי מוגן בסיסמה | `backend/src/middleware/auth.ts` + חיפוש `requireAdmin` |
| משתני סביבה | `backend/src/config.ts` · `backend/.env` |
| מה כל פורט חושף | `frontend/lib/role.ts` |
| איך ה-frontend מדבר עם השרת | `frontend/lib/api.ts` |
| הזדהות אדמין בצד הלקוח | `frontend/lib/adminAuth.ts` |
| מפת המצוקה החיה | `frontend/components/DistressMap.tsx` |
| הניווט של המתנדב | `frontend/components/NavMap.tsx` |
| סימון מסלול בלחיצות | `frontend/components/TrackPicker.tsx` |
| תוכן דפי השיווק | Mongo · `marketing_pages` — נערך בטאב CMS |
| הצבעים והגופנים | `frontend/tailwind.config.ts` · `app/globals.css` |
| הבאגים והמגבלות הידועות | `docs/slide.md` · דף 2 |
| הוראות פריסה לענן | `docs/DEPLOY.md` |

---

> נבנה מקריאה בקוד עצמו. מספרי השורות והנתיבים נכונים למצב הריפו ב-22 באוגוסט 2026.
> גרסה מעוצבת לדפדפן: `docs/מפת-הפרויקט.html`

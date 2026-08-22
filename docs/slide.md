# שקף הגנה — "איפה דפי בתנועה"

---

## דף 1 — פרטי הפרויקט

- **שם הפרויקט:** איפה דפי בתנועה — רשת דפיברילטורים ניידים מעל LoRa/Meshtastic
- **מבצעים:** ______________  ·  ______________
- **GitHub:** `https://github.com/<user>/wheres-defi`  (של כל מבצע)
- **כתובת בענן:** `https://<your-app>.vercel.app`
- **סטאק:** Next.js 14 + Tailwind · Express + TypeScript · PostgreSQL · MongoDB · Leaflet · OpenRouteService · Socket.IO · JWT (access + refresh)
- **3 אפליקציות (אותו קוד, פורט לפי תפקיד):** מוקד/אדמין :3000 · מתנדב :3001 · מטייל :3002

---

## דף 2 — באגים ומגבלות ידועות (Known Issues)

1. **קו ישר כשאין נתיב אופניים** — הניתוב פעיל (ORS, `cycling-regular`). כשהנקודה אינה נתיבה (למשל לחיצה בים) ORS מחזיר 404, והמערכת נופלת ל**קו ישר**, מסומן ב-UI.
2. **`Map container is already initialized`** — שגיאת react-leaflet ב-dev/Fast Refresh: קומפוננטת המפה מנסה להתאתחל שוב על אותו DOM node לאחר hot-reload. **לא קורה ב-production build**, ורענון הדף פותר. (`reactStrictMode:false` כבר מוגדר כדי לצמצם זאת.)
3. **Dead-reckoning מפושט** — מניח מהירות קבועה ואינטרפולציה לינארית לאורך הטרק; אינו מתחשב בעצירות/שיפועים.
4. **SMS/Push מדומים** — אין שליחה אמיתית; זהו סימולטור הדגמה (לפי דרישת המפרט).
5. **סיסמת אדמין 1234** — חלשה במכוון (דרישת הקורס); בפרודקשן תוחלף.
6. **access token בזיכרון בלבד** — אובד ברענון דף; משוחזר אוטומטית דרך refresh cookie.
7. **מפות אונליין** — אריחי OSM נטענים מהרשת. אירוני בפרויקט שכל מטרתו אזורים בלי קליטה; מפות אופליין (PWA) הן stretch שלא מומש.
8. **benchmark דורש זריעה** — יש להריץ `npm run seed -- 500000` לפני `npm run bench`.
9. **3 האפליקציות** — יש להשתמש ב-`dev:admin`/`dev:volunteer`/`dev:hiker` (כל אחת עם `NEXT_DIST_DIR` נפרד); הרצת `next dev` רגיל 3 פעמים על אותה תיקייה דורסת את ה-build ומחזירה 404.
10. **CORS** — ה-Backend מתיר במפורש את שלושת פורטי ה-frontend (`FRONTEND_ORIGINS`).
11. **refresh cookie cross-site** — דפדפן שחוסם third-party cookies → רענון דף ידרוש התחברות מחדש. בפריסה ב-Render מוגדר `COOKIE_CROSS_SITE=true`.
12. **קפיצות mesh לא מדומות** — הרעיון שכל מכשיר הוא ממסר שמעביר הודעה עד ל-Gateway קיים בתרשים בלבד; בקוד ההודעה נכנסת ישר לשרת ב-HTTP. קפיצות אמיתיות דורשות שתי יחידות חומרה לפחות.
13. **התעוררות איטית בענן** — Render בתוכנית החינמית מכבה שירות שלא קיבל בקשה 15 דק׳. יש 4 שירותים, וטעינת דף צריכה 2 מהם (frontend + backend) — ולכן ההמתנה מצטברת ל-~80 שנ׳ ולעיתים הדף נטען לפני שהנתונים מגיעים. להדגמה: לחמם את כל 4 הכתובות מראש.

---

## דף 3 — ארכיטקטורה + קטעי קוד

### זרימה מקצה-לקצה
```
מקור הקריאה (שני מסלולים לאותו createIncident):
  [מוקד :3000] לחיצה על המפה → POST /api/incidents
  [מטייל :3002] כפתור SOS → POST /api/hikers/:id/sos
        → הערכת מיקום המטייל מהמסלול (dead-reckoning)
        ↓
createIncident:  geo-fencing (bounding-box + אינדקס, Haversine)   [PostgreSQL]
   → בחירת מתנדב + הערכת מיקומו → מסלול אופניים                  [OpenRouteService]
   → שמירת אירוע [MongoDB] → התראה היברידית (Push + LoRa)  →  Socket.IO
        ↓
  [מתנדב :3001] התראת אמת רועשת → "אני בדרך" (POST /ack) → ניווט חי → גיבוי LoRa (אופליין)
  [מוקד :3000]  האזעקה מופיעה בזמן אמת בטאב "אזעקות"
```

### קטע 1 — bounding-box + אינדקס (בונוס 2)  `services/geofencing.ts`
```sql
WHERE d.is_working = true
  AND d.lat BETWEEN $3 AND $4   -- מנצל את idx_defib_lat_lon
  AND d.lon BETWEEN $5 AND $6   -- מצמצם מ-500k ל-~300 מועמדים
```
`npm run bench`: **עם אינדקס ~1.2ms (Bitmap Index Scan)** מול **בלי אינדקס ~26ms (Seq Scan)** — פי ~22.

### קטע 2 — dead-reckoning (בונוס 1)  `services/deadReckoning.ts`
```ts
const elapsedH = (now - trackStart) / 3_600_000;
const distanceMeters = speed_kmh * 1000 * elapsedH;   // מרחק משוער שנסע
const p = pointAlongPath(track, distanceMeters);       // נקודה על הטרק
// uncertaintyMeters גדל עם הזמן מאז השידור האחרון → הילת אי-ודאות במפה
```

### קטע 3 — JWT עם רענון  `routes/auth.ts` + `lib/adminAuth.ts`
```ts
// access token קצר (15ד') ב-body; refresh token (7י') ב-httpOnly cookie
// authFetch: על 401 → מנסה /refresh פעם אחת → שולח שוב עם token מרוענן
```

### שני מסדי נתונים — למה?
- **SQL (Postgres):** נתונים רלציוניים עם קשרים ושאילתות טווח (רג'יסטרי + geo-fencing).
- **NoSQL (Mongo):** מסמכים גמישים ללא סכמה קשיחה (אירועים, לוג telemetry, תוכן CMS נערך).

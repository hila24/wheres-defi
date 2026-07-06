// סקריפט הקמת סכמת PostgreSQL. מריצים אותו פעם אחת: `npm run schema`.
// כל הפקודות הן IF NOT EXISTS כדי שאפשר יהיה להריץ שוב בלי לשבור נתונים קיימים.
import { pool, query } from './postgres.js';

// DDL — הגדרת מבנה הטבלאות.
const DDL = `
-- טבלת אדמינים. שומרים רק hash של הסיסמה (bcrypt), לעולם לא סיסמה גולמית.
CREATE TABLE IF NOT EXISTS admins (
  id            SERIAL PRIMARY KEY,
  username      TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- טבלת נרשמים (מתנדבים). ללא סיסמה — הרישום פתוח.
-- category מגביל לשלוש הקטגוריות הזכאיות בלבד (אכיפת זכאות ברמת ה-DB).
CREATE TABLE IF NOT EXISTS users (
  id         SERIAL PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name  TEXT,
  phone      TEXT NOT NULL,
  category   TEXT NOT NULL CHECK (category IN ('defib_with_lora','defib_no_lora','lora_only')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- טבלת הדפיברילטורים — הרג'יסטרי שעליו מתבצע ה-geo-fencing.
CREATE TABLE IF NOT EXISTS defibrillators (
  id                SERIAL PRIMARY KEY,
  owner_id          INTEGER REFERENCES users(id) ON DELETE CASCADE,
  label             TEXT,
  has_lora          BOOLEAN NOT NULL DEFAULT false,
  lora_id           TEXT,                       -- DevEUI ייחודי (רק אם יש לורה)
  lat               DOUBLE PRECISION NOT NULL,
  lon               DOUBLE PRECISION NOT NULL,
  geohash           TEXT NOT NULL,              -- לאינדוקס מרחבי (בונוס 2)
  battery_pct       INTEGER,                    -- NULL אם אין לורה
  is_working        BOOLEAN NOT NULL DEFAULT true,
  last_transmission TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- שדות dead-reckoning (בונוס 1): הערכת מיקום כשאין שידור חי
  track             JSONB,                      -- מערך נקודות [{lat,lon}] של הטרק המתוכנן
  track_start       TIMESTAMPTZ,                -- שעת יציאה לטרק
  track_speed_kmh   DOUBLE PRECISION,           -- מהירות משוערת בקמ"ש
  is_benchmark      BOOLEAN NOT NULL DEFAULT false, -- רשומת רקע ל-benchmark (בונוס 2), מוסתרת מהמפה
  alert_radius_m    INTEGER,                    -- רדיוס אישי: מאיזה מרחק המתנדב מוכן לקבל קריאות (NULL = ללא הגבלה אישית)
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ALTER בטוח למסדי נתונים שכבר קיימים (הריצו schema שוב אחרי הוספת עמודה).
ALTER TABLE defibrillators ADD COLUMN IF NOT EXISTS is_benchmark BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE defibrillators ADD COLUMN IF NOT EXISTS alert_radius_m INTEGER;

-- טבלת מטיילים — אנשים שעלולים להזדקק לעזרה (רוכבים/מטיילים בודדים).
-- הם מגדירים מסלול רב-יומי מראש; אם הם קורסים ואין מיקום מדויק, מעריכים אותו מהמסלול (dead-reckoning).
CREATE TABLE IF NOT EXISTS hikers (
  id                SERIAL PRIMARY KEY,
  first_name        TEXT NOT NULL,
  phone             TEXT NOT NULL,
  lora_id           TEXT,
  lat               DOUBLE PRECISION,          -- מיקום אחרון ידוע (מצ'ק-אין)
  lon               DOUBLE PRECISION,
  track             JSONB,                     -- מסלול הטיול המתוכנן [{lat,lon}]
  track_start       TIMESTAMPTZ,               -- שעת היציאה לטיול
  track_speed_kmh   DOUBLE PRECISION,          -- מהירות התקדמות משוערת
  last_transmission TIMESTAMPTZ NOT NULL DEFAULT now(), -- צ'ק-אין אחרון
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','sos','resolved')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

// אינדקסים — הלב של בונוס 2. בלי אלה, geo-fencing על 50k שורות = Seq Scan מלא.
// עם אינדקס על lat/lon, ה-bounding-box מצטמצם לחיפוש טווח מהיר.
const INDEXES = `
-- אינדקס מורכב (lat, lon) — זה האינדקס שה-bounding-box מנצל: הטווח על lat מצמצם
-- את מרחב החיפוש, ו-lon מסונן בתוך אותו טווח. הרבה יותר סלקטיבי מאינדקס על עמודה בודדת.
CREATE INDEX IF NOT EXISTS idx_defib_lat_lon ON defibrillators (lat, lon);
CREATE INDEX IF NOT EXISTS idx_defib_geohash ON defibrillators (geohash);
`;

async function main() {
  await query(DDL);
  await query(INDEXES);
  console.log('✅ סכמת PostgreSQL הוקמה (טבלאות + אינדקסים)');
  await pool.end(); // סוגרים את מאגר החיבורים כדי שהתהליך יסתיים
}

main().catch((err) => {
  console.error('❌ הקמת סכמה נכשלה:', err);
  process.exit(1);
});

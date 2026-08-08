// זריעת נתוני הדגמה. הרצה: `npm run seed`  (ולסקייל: `npm run seed -- 50000`).
// יוצר: אדמין micha, ~50 דפיברילטורים סביב גוש דן, דפי שיווק, והגדרות סימולטור.
// ארגומנט אופציונלי = כמות רשומות "רקע" נוספות ל-benchmark של האינדקס (בונוס 2).
import bcrypt from 'bcryptjs';
import ngeohash from 'ngeohash';
import { pool, query } from './db/postgres.js';
import { connectMongo, getDb, collections } from './db/mongo.js';
import { config } from './config.js';

// מרכז ההדגמה — גוש דן (כיסוי ניתוב אופניים טוב ב-ORS).
const CENTER = { lat: 32.0853, lon: 34.7818 };

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

const FIRST_NAMES = ['דנה', 'יוסי', 'מיכל', 'אורי', 'נועה', 'איתי', 'שירה', 'עומר', 'תמר', 'רון', 'ליאור', 'גלי'];
const LAST_NAMES = ['כהן', 'לוי', 'מזרחי', 'פרץ', 'ביטון', 'אברהם', 'פרידמן', 'שפירא'];

// בונה טרק קצר (polyline) שמתחיל בנקודה ומתקדם בכיוון אקראי — לצורך dead-reckoning.
function buildTrack(lat: number, lon: number) {
  const points = [{ lat, lon }];
  const bearing = rand(0, 2 * Math.PI);
  for (let i = 1; i <= 6; i++) {
    // כ-0.005 מעלות לצעד ≈ 500 מ'.
    const dLat = 0.005 * i * Math.cos(bearing);
    const dLon = 0.005 * i * Math.sin(bearing);
    points.push({ lat: lat + dLat, lon: lon + dLon });
  }
  return points;
}

async function seedPostgres(backgroundCount: number) {
  // ניקוי לצורך זריעה חוזרת נקייה. RESTART IDENTITY מאפס את ה-serial; CASCADE מוחק תלויות.
  await query('TRUNCATE defibrillators, users, admins, hikers RESTART IDENTITY CASCADE');

  // --- אדמין ---
  const hash = await bcrypt.hash(config.admin.password, 10);
  await query('INSERT INTO admins (username, password_hash) VALUES ($1,$2)', [config.admin.username, hash]);

  // --- ~50 דפיברילטורים "אמיתיים" סביב גוש דן ---
  const DEMO = 50;
  for (let i = 0; i < DEMO; i++) {
    const first = pick(FIRST_NAMES);
    const last = pick(LAST_NAMES);
    const phone = `05${pick([0, 2, 3, 4, 5])}${Math.floor(rand(1000000, 9999999))}`;
    const hasLora = Math.random() < 0.6; // ~60% עם לורה
    const category = hasLora ? 'defib_with_lora' : 'defib_no_lora';

    const [user] = await query<{ id: number }>(
      'INSERT INTO users (first_name, last_name, phone, category) VALUES ($1,$2,$3,$4) RETURNING id',
      [first, last, phone, category]
    );

    // מיקום בפיזור ~8 ק"מ סביב המרכז.
    const lat = CENTER.lat + rand(-0.07, 0.07);
    const lon = CENTER.lon + rand(-0.07, 0.07);
    const geohash = ngeohash.encode(lat, lon, 7);
    const battery = hasLora ? Math.floor(rand(15, 100)) : null; // חלק מתחת ל-20%
    // זמן שידור אחרון אקראי: חלק טרי (דקות), חלק ישן (עד 3 שעות) → מפעיל dead-reckoning.
    const minutesAgo = Math.floor(rand(0, 180));

    // ~חמישית מבעלי הלורה מקבלים טרק מתוכנן להדגמת dead-reckoning.
    const withTrack = hasLora && Math.random() < 0.2;
    const track = withTrack ? JSON.stringify(buildTrack(lat, lon)) : null;
    const trackStart = withTrack ? new Date(Date.now() - rand(10, 40) * 60_000).toISOString() : null;
    const trackSpeed = withTrack ? 15 : null; // 15 קמ"ש

    await query(
      `INSERT INTO defibrillators
        (owner_id, label, has_lora, lora_id, lat, lon, geohash, battery_pct, is_working, last_transmission, track, track_start, track_speed_kmh)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true, now() - ($9 || ' minutes')::interval, $10,$11,$12)`,
      [
        user.id, `${first} — דפיברילטור נייד`, hasLora,
        hasLora ? `DEV-${1000 + i}` : null,
        lat, lon, geohash, battery, String(minutesAgo), track, trackStart, trackSpeed,
      ]
    );
  }
  console.log(`✅ נזרעו ${DEMO} דפיברילטורים אמיתיים + אדמин '${config.admin.username}'`);

  // --- מטיילים לדוגמה (מי שעלול להזדקק לעזרה) ---
  // מטייל עם מסלול רב-יומי שיצא לפני שעה — להדגמת הערכת מיקום ב-SOS.
  const hikerTrack = buildTrack(CENTER.lat + 0.03, CENTER.lon + 0.03);
  await query(
    `INSERT INTO hikers (first_name, phone, lora_id, lat, lon, track, track_start, track_speed_kmh, last_transmission)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,now() - interval '60 minutes',$7, now() - interval '45 minutes')`,
    ['איתן-מטייל', '0521234567', 'DEV-HIKER1', hikerTrack[0].lat, hikerTrack[0].lon, JSON.stringify(hikerTrack), 5]
  );
  // מטייל נוסף ללא מסלול (רק צ'ק-אין אחרון).
  await query(
    `INSERT INTO hikers (first_name, phone, lat, lon, last_transmission)
     VALUES ($1,$2,$3,$4, now() - interval '10 minutes')`,
    ['שיר-מטיילת', '0537654321', CENTER.lat - 0.02, CENTER.lon + 0.01]
  );
  console.log('✅ נזרעו 2 מטיילים לדוגמה');

  // --- רשומות רקע ל-benchmark של האינדקס (בונוס 2) ---
  if (backgroundCount > 0) {
    console.log(`⏳ זורע ${backgroundCount.toLocaleString()} רשומות רקע לפריסה על כל הארץ...`);
    // משתמש רקע יחיד כבעלים לכל רשומות ה-benchmark.
    const [bgUser] = await query<{ id: number }>(
      "INSERT INTO users (first_name, phone, category) VALUES ('רקע','0500000000','defib_no_lora') RETURNING id"
    );
    const BATCH = 1000;
    for (let start = 0; start < backgroundCount; start += BATCH) {
      const n = Math.min(BATCH, backgroundCount - start);
      // בונים INSERT מרובה-שורות עם placeholders — מהיר בהרבה מ-insert בודד לכל שורה.
      const tuples: string[] = [];
      const values: unknown[] = [];
      for (let k = 0; k < n; k++) {
        const lat = rand(29.5, 33.3); // כל שטח ישראל
        const lon = rand(34.3, 35.9);
        const gh = ngeohash.encode(lat, lon, 7);
        const base = values.length;
        values.push(bgUser.id, lat, lon, gh);
        // is_benchmark=true → נכלל ב-benchmark של האינדקס אך מוסתר מהמפה ומה-geo-fencing.
        tuples.push(`($${base + 1}, 'רקע', false, $${base + 2}, $${base + 3}, $${base + 4}, true, now(), true)`);
      }
      await query(
        `INSERT INTO defibrillators (owner_id, label, has_lora, lat, lon, geohash, is_working, last_transmission, is_benchmark)
         VALUES ${tuples.join(',')}`,
        values
      );
    }
    console.log(`✅ נזרעו ${backgroundCount.toLocaleString()} רשומות רקע`);
  }
}

async function seedMongo() {
  const db = getDb();
  // דפי שיווק ברירת מחדל (ניתנים לעריכה ע"י האדמין).
  const pages = [
    {
      slug: 'home_cta',
      title: 'הדקה שחסרה בשטח — היא אתם',
      body: 'בעלי דפיברילטורים, רוכבים ומטיילים — הצטרפו לרשת שמאתרת את המכשיר הקרוב ביותר בזמן אמת, גם בלי קליטה סלולרית.',
    },
    {
      slug: 'join',
      title: 'כשהלב עוצר, המרחק הוא הכול',
      body: 'דום לב בשטח פתוח הוא *מרוץ נגד הזמן*. כל דקה שעוברת בלי דפיברילציה מורידה את סיכויי ההישרדות ב-7%–10%, ואמבולנס במסלול אופניים או בשביל טיול מגיע לרוב הרבה אחרי החלון הזה.\n\nהדפיברילטורים הנייחים תלויים בקניונים ובבנייני משרדים — אבל דום הלב לא מחכה שנגיע לשם. הוא קורה בשביל, בעלייה, בקילומטר השישי של הריצה. *בדיוק במקומות שבהם אין מכשיר*, ולעיתים גם אין קליטה.\n\nלכן אנחנו בונים רשת אחרת: קהילה של רוכבים, מטיילים ומדריכים שנושאים דפיברילטור נייד, ולצידו מכשיר LoRa קטן שמשדר את מיקומם ברדיו — בלי אינטרנט, בלי סלולר, בלי מנוי. כשמגיעה קריאת מצוקה, המערכת מאתרת את הנושא *הקרוב ביותר*, מצלצלת אצלו בקול גם במצב "נא לא להפריע", ומנווטת אותו לזירה.\n\nאתם לא צריכים להיות פרמדיקים. אתם צריכים רק להיות שם.',
    },
    {
      slug: 'buy',
      title: 'מכשיר אחד בתיק. חוליה אחת ברשת.',
      body: 'רשת LoRa *לא שייכת לאף חברת תקשורת*. היא נבנית ממכשירים קטנים שאנשים כמוכם מפעילים — וכל מכשיר כזה הוא גם משדר וגם ממסר לאחרים.\n\nהמשמעות פשוטה: ככל שיותר אנשים נושאים מכשיר, כך מרחיבים יחד את השטח שבו אפשר לקרוא לעזרה. גם בוואדי, גם ביער, גם בשמורה שבה הטלפון מראה "אין שירות".\n\nהמכשיר לא דורש תחזוקה יומיומית: מצמידים אותו לתיק או לאופניים, מפעילים *פעם אחת*, והוא משדר "ציוץ" קצר עם מיקום ומצב סוללה. השאר קורה לבד.\n\nחשוב: בחרו דגם בתדר 433MHz — התדר החופשי המורשה בישראל, ללא סים וללא דמי מנוי.',
    },
    {
      slug: 'hiker',
      title: 'מי יידע איפה אתם, כשלא תוכלו להגיד?',
      body: 'כמעט כל חילוץ בשטח מתחיל באותה שאלה: *איפה הם בכלל?* לפעמים אין תשובה — הטלפון מת, אין קליטה, או שמי שנפגע כבר לא יכול לענות.\n\nלכן לפני שיוצאים, מסמנים על המפה את המסלול המתוכנן ואת שעת היציאה. מדי יום שולחים צ׳ק-אין קצר, והמערכת יודעת איפה הייתם לאחרונה ולאן הייתם אמורים להמשיך.\n\nאם משהו משתבש — כפתור *SOS* אחד מספיק. גם אם אין רגע לפני GPS מדויק, המערכת מעריכה את מיקומכם לפי המסלול והזמן שחלף, מסמנת אזור חיפוש מצומצם, ומכוונת לשם את המתנדב הקרוב עם דפיברילטור.\n\nטיול בטוח הוא לא טיול בלי סיכון. הוא טיול שבו יודעים איפה לחפש אתכם.',
    },
    {
      slug: 'maintain',
      title: 'רשת שמצילה חיים חייבת להיות חיה בעצמה',
      body: 'הדבר הגרוע ביותר שיכול לקרות ברשת חירום הוא מכשיר שנראה זמין על המפה — *ובפועל כבוי, ריק או נשכח בארון*.\n\nלכן כל מכשיר משדר "ציוץ" קצר עם מיקום ומצב סוללה, והמערכת מנטרת את הצי כולו ברקע. יורדת הסוללה מתחת ל-20%? נשלחת התראת טעינה לבעל המכשיר. לא התקבל שידור זמן רב? המכשיר מסומן כ"לא ודאי" ולא ייבחר כמענה הראשון לאירוע.\n\nכך המפה שהמוקד רואה נשארת מפה של מכשירים שבאמת יגיעו.',
    },
  ];
  for (const p of pages) {
    await db.collection(collections.marketing).updateOne({ slug: p.slug }, { $set: { ...p, updatedAt: new Date() } }, { upsert: true });
  }
  // הגדרות סימולטור ברירת מחדל.
  // מטפסים את האוסף עם _id מסוג string (כמו ב-services/settings.ts) — אחרת tsc מצפה ל-ObjectId ו-npm run build נכשל.
  await db.collection<{ _id: string; radiusMeters: number }>(collections.settings).updateOne({ _id: 'simulator' }, { $set: { radiusMeters: 3000 } }, { upsert: true });
  console.log('✅ נזרעו דפי שיווק והגדרות סימולטור ב-MongoDB');
}

async function main() {
  const backgroundCount = Number(process.argv[2] ?? 0) || 0;
  await connectMongo();
  await seedPostgres(backgroundCount);
  await seedMongo();
  await pool.end();
  process.exit(0); // סוגרים גם את חיבור ה-Mongo ע"י יציאה
}

main().catch((err) => {
  console.error('❌ זריעה נכשלה:', err);
  process.exit(1);
});

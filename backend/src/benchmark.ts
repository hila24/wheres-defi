// בונוס 2 — הדגמת השפעת האינדקס המרחבי. הרצה: `npm run bench`.
// דורש שנזרעו רשומות רקע: `npm run seed -- 500000`.
//
// שני דברים שהגרסה הראשונה עשתה לא נכון, ותוקנו כאן:
//  1. היא הריצה DROP INDEX על מה שכתוב ב-PG_CONNECTION_STRING — כולל מסד הענן —
//     ושחזרה אותו רק בסוף. עצירה באמצע השאירה את הפרודקשן בלי אינדקס.
//     כאן: הרצה מול מסד מקומי בלבד, ובלי למחוק אינדקס בכלל (enable_indexscan=off
//     מבטל את השימוש בו לשאילתה אחת, בתוך טרנזקציה — האינדקס עצמו לא נוגע).
//  2. היא מדדה שאילתה אחרת מזו שהמערכת מריצה: בלי JOIN users, בלי is_working
//     ובלי is_benchmark. כאן נמדדת בדיוק שאילתת ה-geo-fencing מ-services/geofencing.ts.
import { pool, query } from './db/postgres.js';
import { config } from './config.js';
import { boundingBox } from './services/geo.js';

const CENTER = { lat: 32.0853, lon: 34.7818 };
const RADIUS_M = 3000;

// בדיוק ה-pre-filter של שאילתת ה-geo-fencing (אותם תנאים, אותו JOIN).
// $1..$4 = גבולות התיבה.
const GEOFENCE_PREFILTER = `
SELECT d.id
FROM defibrillators d
JOIN users u ON u.id = d.owner_id
WHERE d.is_working = true
  AND d.is_benchmark = false
  AND d.lat BETWEEN $1 AND $2
  AND d.lon BETWEEN $3 AND $4`;

// מריץ EXPLAIN ANALYZE ומחזיר את שורת הסריקה + זמן ההרצה.
async function explain(label: string, params: number[], disableIndexScan: boolean) {
  // טרנזקציה: ה-SET המקומי חי רק בתוכה ומתגלגל אחורה ביציאה — אין שאריות על המסד.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (disableIndexScan) {
      await client.query('SET LOCAL enable_indexscan = off');
      await client.query('SET LOCAL enable_bitmapscan = off');
    }
    const res = await client.query<{ 'QUERY PLAN': string }>(
      `EXPLAIN (ANALYZE, TIMING ON) ${GEOFENCE_PREFILTER}`,
      params
    );
    const plan = res.rows.map((r) => r['QUERY PLAN']);
    // דווקא השורה של defibrillators. find על /Scan/ סתם היה מחזיר את הסריקה של
    // users (ה-JOIN) — שאין לה שום קשר לאינדקס שאנחנו מודדים.
    const scan = plan.find((l) => /Scan/.test(l) && /defibrillators/.test(l))?.trim()
      ?? plan.find((l) => /Scan/.test(l))?.trim();
    const time = plan.find((l) => /Execution Time/.test(l))?.trim();
    console.log(`\n▶ ${label}`);
    console.log('  סוג סריקה:', scan);
    console.log('  ', time);
    // מחזירים את הזמן במילישניות כדי לחשב את היחס.
    const ms = time ? Number(time.replace(/[^0-9.]/g, '')) : NaN;
    return ms;
  } finally {
    await client.query('ROLLBACK').catch(() => {});
    client.release();
  }
}

function isLocalDb(connectionString: string): boolean {
  return /@?(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(connectionString) || !connectionString.includes('@');
}

async function main() {
  // מדידת ביצועים מריצה EXPLAIN ANALYZE על טבלה שלמה ומשנה פרמטרים של המתכנן.
  // זה לא משהו שרוצים לעשות מול מסד שמשרת משתמשים.
  if (!isLocalDb(config.pg.connectionString)) {
    console.error('❌ ה-benchmark מסרב לרוץ מול מסד לא-מקומי.');
    console.error('   PG_CONNECTION_STRING מצביע על מסד מרוחק. הצביעו על מסד מקומי והריצו שוב.');
    process.exit(1);
  }

  const [{ count }] = await query<{ count: string }>('SELECT count(*)::int AS count FROM defibrillators');
  console.log(`סה"כ רשומות בטבלה: ${Number(count).toLocaleString()}`);
  if (Number(count) < 10_000) {
    console.log('⚠️  מעט רשומות. להדגמה מלאה הריצו קודם: npm run seed -- 500000');
  }

  // מוודאים שהאינדקס המורכב קיים לפני המדידה.
  await query('CREATE INDEX IF NOT EXISTS idx_defib_lat_lon ON defibrillators (lat, lon)');
  await query('ANALYZE defibrillators'); // סטטיסטיקות עדכניות, אחרת המתכנן מנחש

  const box = boundingBox(CENTER.lat, CENTER.lon, RADIUS_M);
  const params = [box.minLat, box.maxLat, box.minLon, box.maxLon];

  const withIndex = await explain('עם אינדקס (lat, lon) — Index/Bitmap Scan צפוי', params, false);
  const without = await explain('בלי אינדקס — Seq Scan (סורק את כל הטבלה)', params, true);

  // על טבלה קטנה Postgres בוחר Seq Scan בשני המקרים (וזה נכון מבחינתו) — היחס
  // שיוצא הוא רעש מדידה. הדפסת "פי 0.7" כאילו היא תוצאה היא בדיוק סוג ההטעיה
  // שה-benchmark הזה אמור למנוע, ולכן במצב הזה לא מדפיסים יחס בכלל.
  const enoughRows = Number(count) >= 10_000;
  if (!enoughRows) {
    console.log('\n📊 אין מספיק שורות למדידה משמעותית — היחס לא מוצג.');
    console.log('   הריצו: npm run seed -- 500000  ואז npm run bench');
  } else if (Number.isFinite(withIndex) && Number.isFinite(without) && withIndex > 0) {
    console.log(`\n📊 היחס: פי ${(without / withIndex).toFixed(1)} מהיר יותר עם האינדקס.`);
  }
  console.log('   (האינדקס לא נמחק באף שלב — ההשוואה נעשתה ע"י כיבוי השימוש בו בתוך טרנזקציה.)');
  await pool.end();
}

main().catch(async (err) => {
  console.error('❌ benchmark נכשל:', err);
  await pool.end().catch(() => {});
  process.exit(1);
});

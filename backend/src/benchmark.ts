// בונוס 2 — הדגמת השפעת האינדקס המרחבי. הרצה: `npm run bench`.
// משווה EXPLAIN ANALYZE של שאילתת ה-bounding-box עם אינדקס ובלעדיו.
// דורש שנזרעו רשומות רקע: `npm run seed -- 50000`.
import { pool, query } from './db/postgres.js';
import { boundingBox } from './services/geo.js';

// אותה שאילתה שמריץ ה-geo-fencing (שלב ה-pre-filter של תיבת המלבן).
const box = boundingBox(32.0853, 34.7818, 3000);
const SELECT = `
SELECT id FROM defibrillators
WHERE lat BETWEEN ${box.minLat} AND ${box.maxLat}
  AND lon BETWEEN ${box.minLon} AND ${box.maxLon}`;

// מריץ EXPLAIN ANALYZE ומחזיר את שורת ה-plan הראשונה + זמן ההרצה.
async function explain(label: string) {
  const rows = await query<{ 'QUERY PLAN': string }>(`EXPLAIN (ANALYZE, TIMING ON) ${SELECT}`);
  const plan = rows.map((r) => r['QUERY PLAN']);
  const scanLine = plan.find((l) => /Scan/.test(l))?.trim();
  const timeLine = plan.find((l) => /Execution Time/.test(l))?.trim();
  console.log(`\n▶ ${label}`);
  console.log('  סוג סריקה:', scanLine);
  console.log('  ', timeLine);
}

async function main() {
  const [{ count }] = await query<{ count: string }>('SELECT count(*)::int AS count FROM defibrillators');
  console.log(`סה"כ רשומות בטבלה: ${Number(count).toLocaleString()}`);
  if (Number(count) < 10000) {
    console.log('⚠️  מעט רשומות. להדגמה מלאה הריצו קודם: npm run seed -- 50000');
  }

  // מוודאים שהאינדקס המורכב קיים לפני המדידה הראשונה.
  await query('CREATE INDEX IF NOT EXISTS idx_defib_lat_lon ON defibrillators (lat, lon)');

  // 1) עם האינדקס המורכב (המצב הרגיל).
  await explain('עם אינדקס (lat, lon) — Index Scan צפוי');

  // 2) בלי האינדקס — מפילים זמנית ובודקים שוב.
  await query('DROP INDEX IF EXISTS idx_defib_lat_lon');
  await explain('בלי אינדקס — Seq Scan (סורק את כל הטבלה)');

  // 3) משחזרים את האינדקס.
  await query('CREATE INDEX IF NOT EXISTS idx_defib_lat_lon ON defibrillators (lat, lon)');
  console.log('\n✅ האינדקס שוחזר.');
  await pool.end();
}

main().catch((err) => { console.error('❌ benchmark נכשל:', err); process.exit(1); });

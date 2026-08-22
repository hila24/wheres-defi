// טיימר שמדמה מכשירי LoRa שמשדרים מעצמם — "העדכון השקט" מהמפרט.
// בעולם האמיתי המכשיר הפיזי שולח ציוץ פעם בשעה או ביום. כאן, בהיעדר חומרה,
// הטיימר בוחר מכשיר עם לורה, מזיז אותו קצת, מוריד לו מעט סוללה, ומחיל ציוץ —
// בלי שאף אדם לוחץ על כלום.
import { config } from '../config.js';
import { query } from '../db/postgres.js';
import { applyChirp } from './telemetry.js';

interface LoraDevice {
  id: number;
  lat: number;
  lon: number;
  battery_pct: number | null;
}

// כמה אחוזי סוללה יורדים בכל ציוץ, וכמה מעלות המכשיר "זז" (בערך 50-150 מ').
const DRAIN_MIN = 1, DRAIN_MAX = 3;
const DRIFT = 0.0012;
// מתחת לסף הזה מניחים שהבעל קיבל את התראת התחזוקה והטעין את המכשיר.
// בלי ההטענה הזו כל הצי מתרוקן תוך שעות ונשאר תקוע על המינימום — הדגמה מתה.
const RECHARGE_BELOW = 10;
const RECHARGE_TO_MIN = 85, RECHARGE_TO_MAX = 100;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

// מחיל ציוץ אחד על מכשיר אקראי שיש לו לורה. מוחזר ה-id ששידר, או null אם אין מועמדים.
async function chirpOnce(): Promise<number | null> {
  // רק מכשירים עם לורה — בלי לורה אין מה לשדר. ורשומות ה-benchmark מוחרגות.
  const rows = await query<LoraDevice>(
    `SELECT id, lat, lon, battery_pct FROM defibrillators
     WHERE has_lora = true AND is_benchmark = false
     ORDER BY random() LIMIT 1`
  );
  const device = rows[0];
  if (!device) return null;

  // הסוללה מתרוקנת בהדרגה — כך ההתראה מתחת ל-20% מגיעה מעצמה, בלי לביים אותה.
  // וכשהיא מתרוקנת ממש, המכשיר "מוטען" וחוזר למעלה. כך המחזור מתמשך:
  // ירידה → התראת תחזוקה → הטענה → ירידה, במקום צי שכולו תקוע על 4%.
  const current = device.battery_pct ?? Math.floor(rand(60, 100));
  const battery = current <= RECHARGE_BELOW
    ? Math.round(rand(RECHARGE_TO_MIN, RECHARGE_TO_MAX))
    : Math.round(current - rand(DRAIN_MIN, DRAIN_MAX));

  await applyChirp({
    defibId: device.id,
    battery_pct: battery,
    lat: device.lat + rand(-DRIFT, DRIFT),
    lon: device.lon + rand(-DRIFT, DRIFT),
  });
  return device.id;
}

/**
 * מפעיל את הטיימר. מרווח 0 (או שלילי) מכבה אותו לגמרי —
 * שימושי בבדיקות ובענן, שם לא רוצים כתיבות רקע מתמידות.
 */
export function startChirpScheduler(): NodeJS.Timeout | null {
  const ms = config.telemetry.intervalMs;
  if (ms <= 0) {
    console.log('⏸️  טיימר הציוצים כבוי (TELEMETRY_INTERVAL_MS=0)');
    return null;
  }

  const minutes = (ms / 60_000).toFixed(1).replace(/\.0$/, '');
  console.log(`📡 טיימר הציוצים פעיל — מכשיר אקראי משדר כל ${minutes} דק׳`);

  const timer = setInterval(() => {
    // שגיאה בציוץ בודד (למשל המסד לא זמין לרגע) לא אמורה להפיל את השרת.
    chirpOnce().catch((err) => console.warn('⚠️  ציוץ אוטומטי נכשל:', (err as Error).message));
  }, ms);

  timer.unref(); // לא מעכב יציאה של התהליך (חשוב ל-tsx watch ולסקריפטים)
  return timer;
}

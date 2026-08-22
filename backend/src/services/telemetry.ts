// שירות ה"ציוץ" (telemetry) — קליטת שידור LoRa ממכשיר ועדכון הרג'יסטרי.
// משותף לשני מקורות, בדיוק כמו createIncident:
//  (1) הזרקה ידנית מטאב הסימולטור באדמין (POST /api/simulator/telemetry)
//  (2) הטיימר האוטומטי (chirpScheduler) שמדמה מכשיר שמשדר מעצמו
// כך "העדכון השקט" מהמפרט נכתב פעם אחת בלבד.
import { getDb, collections } from '../db/mongo.js';
import { query } from '../db/postgres.js';
import { emit } from '../realtime.js';

// מתחת לסף הזה נשלחת התראת תחזוקה אוטומטית לבעל המכשיר (דרישת המפרט).
export const LOW_BATTERY_THRESHOLD = 20;

export interface ChirpInput {
  defibId: number;
  battery_pct?: number;
  lat?: number;
  lon?: number;
}

export interface ChirpResult {
  ok: true;
  defibId: number;
  battery_pct: number | null;
  lowBattery: boolean;
}

/**
 * מחיל ציוץ יחיד: מעדכן את הטבלה, רושם ללוג ב-Mongo, ומשדר לזמן אמת.
 * מחזיר null אם המכשיר לא קיים (כדי שה-route יוכל להחזיר 404).
 */
export async function applyChirp(input: ChirpInput): Promise<ChirpResult | null> {
  const { defibId, battery_pct, lat, lon } = input;

  // בונים עדכון דינמי רק לשדות שסופקו; last_transmission תמיד מתעדכן ל-now().
  const sets: string[] = ['last_transmission = now()'];
  const vals: unknown[] = [];
  if (typeof battery_pct === 'number') { vals.push(battery_pct); sets.push(`battery_pct = $${vals.length}`); }
  if (typeof lat === 'number') { vals.push(lat); sets.push(`lat = $${vals.length}`); }
  if (typeof lon === 'number') { vals.push(lon); sets.push(`lon = $${vals.length}`); }
  vals.push(defibId);

  const rows = await query<{ id: number; battery_pct: number | null; owner_first_name: string }>(
    `UPDATE defibrillators SET ${sets.join(', ')} WHERE id = $${vals.length}
     RETURNING id, battery_pct, (SELECT first_name FROM users WHERE users.id = defibrillators.owner_id) AS owner_first_name`,
    vals
  );
  if (rows.length === 0) return null;
  const updated = rows[0];

  // רושמים את הציוץ ב-MongoDB (לוג telemetry לאורך זמן).
  await getDb().collection(collections.telemetry).insertOne({
    defibId, battery_pct: updated.battery_pct, lat, lon, at: new Date(),
  });

  // התראת תחזוקה: אם הסוללה ירדה מתחת לסף — משדרים התראה לאדמין/בעל המכשיר.
  const lowBattery = updated.battery_pct !== null && updated.battery_pct < LOW_BATTERY_THRESHOLD;
  if (lowBattery) {
    emit('maintenance:lowBattery', {
      defibId, battery_pct: updated.battery_pct, owner: updated.owner_first_name,
    });
  }

  emit('telemetry:chirp', { defibId, battery_pct: updated.battery_pct });
  return { ok: true, defibId, battery_pct: updated.battery_pct, lowBattery };
}

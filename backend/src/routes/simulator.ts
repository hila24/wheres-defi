// נתיבי הסימולטור: הגדרות רדיוס + הזרקת "ציוץ" LoRa (telemetry) מדומה.
import { Router } from 'express';
import { getDb, collections } from '../db/mongo.js';
import { query } from '../db/postgres.js';
import { requireAdmin } from '../middleware/auth.js';
import { getSettings, setRadius } from '../services/settings.js';
import { emit } from '../realtime.js';

export const simulatorRouter = Router();

// GET /api/simulator/settings — ציבורי (דף המצוקה צריך לדעת את הרדיוס).
simulatorRouter.get('/settings', async (_req, res) => {
  res.json(await getSettings());
});

// PUT /api/simulator/settings — עדכון רדיוס (מוגן אדמין).
simulatorRouter.put('/settings', requireAdmin, async (req, res) => {
  const { radiusMeters } = req.body ?? {};
  if (typeof radiusMeters !== 'number' || radiusMeters <= 0) {
    return res.status(400).json({ error: 'radiusMeters חייב להיות מספר חיובי' });
  }
  res.json(await setRadius(radiusMeters));
});

// POST /api/simulator/telemetry — מדמה "ציוץ" LoRa ממכשיר: מעדכן סוללה/מיקום/זמן שידור.
// זה הערוץ ה"שקט" מהמפרט — עדכון אוטומטי של הרג'יסטרי דרך רשת ה-LoRa.
simulatorRouter.post('/telemetry', async (req, res) => {
  const { defibId, battery_pct, lat, lon } = req.body ?? {};
  if (typeof defibId !== 'number') return res.status(400).json({ error: 'נדרש defibId' });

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
  if (rows.length === 0) return res.status(404).json({ error: 'מכשיר לא נמצא' });
  const updated = rows[0];

  // רושמים את הציוץ ב-MongoDB (לוג telemetry לאורך זמן).
  await getDb().collection(collections.telemetry).insertOne({
    defibId, battery_pct: updated.battery_pct, lat, lon, at: new Date(),
  });

  // התראת תחזוקה: אם הסוללה ירדה מתחת ל-20% — משדרים התראה לאדמין/בעל המכשיר.
  if (updated.battery_pct !== null && updated.battery_pct < 20) {
    emit('maintenance:lowBattery', {
      defibId, battery_pct: updated.battery_pct, owner: updated.owner_first_name,
    });
  }

  emit('telemetry:chirp', { defibId, battery_pct: updated.battery_pct });
  res.json({ ok: true, battery_pct: updated.battery_pct });
});

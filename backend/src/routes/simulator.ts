// נתיבי הסימולטור: הגדרות רדיוס + הזרקת "ציוץ" LoRa (telemetry) מדומה.
import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { getSettings, setRadius } from '../services/settings.js';
import { applyChirp } from '../services/telemetry.js';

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
// זה הערוץ ה"שקט" מהמפרט. אותה לוגיקה בדיוק מופעלת גם ע"י הטיימר האוטומטי
// (services/chirpScheduler.ts) — כאן רק מאמתים קלט וקוראים לשירות.
simulatorRouter.post('/telemetry', async (req, res) => {
  const { defibId, battery_pct, lat, lon } = req.body ?? {};
  if (typeof defibId !== 'number') return res.status(400).json({ error: 'נדרש defibId' });

  const result = await applyChirp({ defibId, battery_pct, lat, lon });
  if (!result) return res.status(404).json({ error: 'מכשיר לא נמצא' });

  res.json({ ok: true, battery_pct: result.battery_pct });
});

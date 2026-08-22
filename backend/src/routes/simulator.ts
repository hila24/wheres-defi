// נתיבי הסימולטור: הגדרות רדיוס + הזרקת "ציוץ" LoRa (telemetry) מדומה.
import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { getSettings, setRadius } from '../services/settings.js';
import { applyChirp } from '../services/telemetry.js';
import { clampRadius, MIN_RADIUS_M, MAX_RADIUS_M } from '../services/incident.js';
import { ah, parseId } from '../middleware/asyncHandler.js';

export const simulatorRouter = Router();

// GET /api/simulator/settings — ציבורי (דף המצוקה צריך לדעת את הרדיוס).
simulatorRouter.get('/settings', ah(async (_req, res) => {
  res.json(await getSettings());
}));

// PUT /api/simulator/settings — עדכון רדיוס (מוגן אדמין).
simulatorRouter.put('/settings', requireAdmin, ah(async (req, res) => {
  const { radiusMeters } = req.body ?? {};
  if (typeof radiusMeters !== 'number' || !Number.isFinite(radiusMeters) || radiusMeters <= 0) {
    return res.status(400).json({ error: 'radiusMeters חייב להיות מספר חיובי' });
  }
  if (radiusMeters < MIN_RADIUS_M || radiusMeters > MAX_RADIUS_M) {
    return res.status(400).json({ error: `radiusMeters חייב להיות בין ${MIN_RADIUS_M} ל-${MAX_RADIUS_M} מטרים` });
  }
  res.json(await setRadius(clampRadius(radiusMeters)));
}));

// POST /api/simulator/telemetry — מדמה "ציוץ" LoRa ממכשיר: מעדכן סוללה/מיקום/זמן שידור.
// מוגן אדמין: הזרקת ציוץ משנה מיקום וסוללה של מכשיר אמיתי בטבלה, ולכן אינה פעולה ציבורית.
// אותה לוגיקה בדיוק מופעלת גם ע"י הטיימר האוטומטי (services/chirpScheduler.ts).
simulatorRouter.post('/telemetry', requireAdmin, ah(async (req, res) => {
  const { defibId, battery_pct, lat, lon } = req.body ?? {};
  const id = parseId(String(defibId));
  if (id === null) return res.status(400).json({ error: 'נדרש defibId מספרי' });
  if (battery_pct !== undefined && (typeof battery_pct !== 'number' || battery_pct < 0 || battery_pct > 100)) {
    return res.status(400).json({ error: 'battery_pct חייב להיות בין 0 ל-100' });
  }

  const result = await applyChirp({ defibId: id, battery_pct, lat, lon });
  if (!result) return res.status(404).json({ error: 'מכשיר לא נמצא' });

  res.json({ ok: true, battery_pct: result.battery_pct });
}));

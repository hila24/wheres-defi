// ניהול הרג'יסטרי — קריאה ציבורית (למפה) + עריכה/מחיקה מוגנת-אדמין.
import { Router } from 'express';
import { query } from '../db/postgres.js';
import { requireAdmin } from '../middleware/auth.js';
import { ah, parseId } from '../middleware/asyncHandler.js';

export const devicesRouter = Router();

// GET /api/devices — כל הדפיברילטורים (ציבורי; משמש את המפה ואת מסך האדמין).
// שים לב: אין כאן owner_phone. זו רשימה ציבורית לחלוטין (גם אפליקציית המטייל טוענת אותה),
// ומספרי הטלפון של המתנדבים לא צריכים להיות בה — הם נחוצים רק למוקד, ורק באירוע פעיל.
devicesRouter.get('/', ah(async (_req, res) => {
  const rows = await query(
    `SELECT d.id, d.label, d.has_lora, d.lora_id, d.lat, d.lon, d.battery_pct,
            d.is_working, d.last_transmission, d.alert_radius_m,
            u.first_name AS owner_first_name
     FROM defibrillators d JOIN users u ON u.id = d.owner_id
     WHERE d.is_benchmark = false
     ORDER BY d.id`
  );
  res.json(rows);
}));

// PUT /api/devices/:id/alert-radius — עדכון הרדיוס האישי בידי המתנדב עצמו.
// ציבורי (למתנדבים אין התחברות) — מזוהים לפי מזהה המכשיר, בדומה ל-telemetry.
// שליחת null מנקה את ההגבלה האישית (חוזרים לרדיוס הגלובלי בלבד).
devicesRouter.put('/:id/alert-radius', ah(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'מזהה מכשיר לא תקין' });
  const { alertRadiusM } = req.body ?? {};
  if (alertRadiusM !== null && (typeof alertRadiusM !== 'number' || !Number.isFinite(alertRadiusM) || alertRadiusM <= 0)) {
    return res.status(400).json({ error: 'alertRadiusM חייב להיות מספר חיובי או null' });
  }
  // תקרה: רדיוס אישי מעל 100 ק"מ חסר משמעות ורק מנפח את החיפוש.
  const value = alertRadiusM === null ? null : Math.min(Math.round(alertRadiusM), 100_000);
  const rows = await query<{ id: number; alert_radius_m: number | null }>(
    'UPDATE defibrillators SET alert_radius_m = $1 WHERE id = $2 RETURNING id, alert_radius_m',
    [value, id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'מכשיר לא נמצא' });
  res.json({ ok: true, alert_radius_m: rows[0].alert_radius_m });
}));

// GET /api/devices/users — כל הנרשמים (מוגן אדמין; לניהול בסיס הנתונים).
devicesRouter.get('/users', requireAdmin, ah(async (_req, res) => {
  const rows = await query('SELECT id, first_name, last_name, phone, category, created_at FROM users ORDER BY id');
  res.json(rows);
}));

// PATCH /api/devices/:id — עדכון שדות מכשיר (מוגן אדמין).
// מעדכנים רק שדות שמותר לערוך; רשימה לבנה מונעת עדכון עמודות רגישות.
devicesRouter.patch('/:id', requireAdmin, ah(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'מזהה מכשיר לא תקין' });
  const allowed = ['label', 'is_working', 'battery_pct', 'has_lora', 'alert_radius_m'] as const;
  const updates: string[] = [];
  const values: unknown[] = [];
  for (const field of allowed) {
    if (field in (req.body ?? {})) {
      values.push(req.body[field]);
      updates.push(`${field} = $${values.length}`);
    }
  }
  if (updates.length === 0) return res.status(400).json({ error: 'אין שדות לעדכון' });
  values.push(id); // הפרמטר האחרון הוא ה-id ל-WHERE
  const rows = await query(
    `UPDATE defibrillators SET ${updates.join(', ')} WHERE id = $${values.length} RETURNING id`,
    values
  );
  if (rows.length === 0) return res.status(404).json({ error: 'מכשיר לא נמצא' });
  res.json({ ok: true });
}));

// DELETE /api/devices/user/:id — מחיקת נרשם (ומכשיריו דרך ON DELETE CASCADE) — מוגן אדמין.
devicesRouter.delete('/user/:id', requireAdmin, ah(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'מזהה משתמש לא תקין' });
  const rows = await query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
  if (rows.length === 0) return res.status(404).json({ error: 'משתמש לא נמצא' });
  res.json({ ok: true });
}));

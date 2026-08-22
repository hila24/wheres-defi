// נתיבי המטיילים — מי שעלול להזדקק לעזרה. רישום + מסלול רב-יומי + צ'ק-אין + SOS.
import { Router } from 'express';
import { query } from '../db/postgres.js';
import { estimatePosition } from '../services/deadReckoning.js';
import { createIncident, redactContact } from '../services/incident.js';
import { requireAdmin } from '../middleware/auth.js';
import { ah, parseId } from '../middleware/asyncHandler.js';

export const hikersRouter = Router();

interface HikerRow {
  id: number;
  first_name: string;
  phone: string;
  lora_id: string | null;
  lat: number | null;
  lon: number | null;
  track: { lat: number; lon: number }[] | null;
  track_start: string | null;
  track_speed_kmh: number | null;
  last_transmission: string;
  status: string;
}

// השדות שאפליקציית המטייל צריכה כדי להציג את המסך שלה.
// אין כאן phone: הנתיב ציבורי (למטיילים אין התחברות, הזהות היא מזהה בדפדפן),
// ולכן החזרת טלפון הייתה מאפשרת לשלוף את מספרי כל המטיילים במנייה פשוטה של מזהים.
const PUBLIC_FIELDS = `id, first_name, lora_id, lat, lon, track, track_start,
                       track_speed_kmh, last_transmission, status`;

// POST /api/hikers/register — מטייל נרשם ומגדיר מסלול רב-יומי (אופציונלי).
hikersRouter.post('/register', ah(async (req, res) => {
  const { firstName, phone, loraId, track, trackSpeedKmh, trackStart: trackStartIn } = req.body ?? {};
  if (!firstName || !phone) return res.status(400).json({ error: 'שם פרטי ומספר נייד הם שדות חובה' });

  try {
    const hasTrack = Array.isArray(track) && track.length >= 2;
    const startPt = hasTrack ? track[0] : null;
    // מיקום התחלתי = תחילת המסלול; מהירות ברירת מחדל 5 קמ"ש (הליכה).
    const lat = startPt ? startPt.lat : null;
    const lon = startPt ? startPt.lon : null;
    const trackJson = hasTrack ? JSON.stringify(track) : null;
    // שעת יציאה: מהמשתמש אם סופקה, אחרת "עכשיו".
    const trackStart = hasTrack ? (trackStartIn ? new Date(trackStartIn).toISOString() : new Date().toISOString()) : null;
    const speed = hasTrack ? (typeof trackSpeedKmh === 'number' && trackSpeedKmh > 0 ? trackSpeedKmh : 5) : null;

    // last_transmission = שעת היציאה (במסלול): בשעת היציאה המטייל היה בנקודת ההתחלה, וזו
    // ה"עמדה הידועה" האחרונה עד לצ'ק-אין הבא. משם dead-reckoning מתקדם קדימה.
    const [row] = await query<{ id: number }>(
      `INSERT INTO hikers (first_name, phone, lora_id, lat, lon, track, track_start, track_speed_kmh, last_transmission)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::timestamptz,$8, COALESCE($7::timestamptz, now())) RETURNING id`,
      [firstName, phone, loraId || null, lat, lon, trackJson, trackStart, speed]
    );
    return res.status(201).json({ ok: true, hikerId: row.id });
  } catch (err) {
    console.error('שגיאת רישום מטייל:', err);
    return res.status(500).json({ error: 'הרישום נכשל' });
  }
}));

// GET /api/hikers — כל המטיילים (מוגן אדמין: זו רשימת אנשים עם מסלולים וסטטוס מצוקה).
hikersRouter.get('/', requireAdmin, ah(async (_req, res) => {
  const rows = await query<HikerRow>('SELECT * FROM hikers ORDER BY id DESC');
  return res.json(rows);
}));

// GET /api/hikers/:id — טעינת מצב המטייל (לאפליקציה שלו).
hikersRouter.get('/:id', ah(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'מזהה מטייל לא תקין' });
  const [h] = await query<HikerRow>(`SELECT ${PUBLIC_FIELDS} FROM hikers WHERE id = $1`, [id]);
  if (!h) return res.status(404).json({ error: 'מטייל לא נמצא' });
  return res.json(h);
}));

// PATCH /api/hikers/:id/track — הגדרה/עדכון של מסלול הטיול (גם לאחר ההרשמה).
// trackStart (שעת יציאה) מגיע מהמשתמש; אם לא סופק — ברירת מחדל "עכשיו".
hikersRouter.patch('/:id/track', ah(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'מזהה מטייל לא תקין' });
  const { track, trackSpeedKmh, trackStart } = req.body ?? {};
  if (!Array.isArray(track) || track.length < 2) {
    return res.status(400).json({ error: 'נדרש מסלול עם לפחות 2 נקודות' });
  }
  const speed = typeof trackSpeedKmh === 'number' && trackSpeedKmh > 0 ? trackSpeedKmh : 5;
  const start = trackStart ? new Date(trackStart).toISOString() : new Date().toISOString();
  // last_transmission = שעת היציאה: זו העמדה הידועה שממנה dead-reckoning מתקדם.
  const rows = await query<{ id: number }>(
    `UPDATE hikers SET track = $1::jsonb, track_start = $2::timestamptz, track_speed_kmh = $3,
       lat = $4, lon = $5, last_transmission = $2::timestamptz WHERE id = $6 RETURNING id`,
    [JSON.stringify(track), start, speed, track[0].lat, track[0].lon, id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'מטייל לא נמצא' });
  return res.json({ ok: true });
}));

// POST /api/hikers/:id/start — "יציאה עכשיו": מעדכן את שעת היציאה לרגע זה בלי לצייר מחדש את המסלול.
hikersRouter.post('/:id/start', ah(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'מזהה מטייל לא תקין' });
  const rows = await query<{ id: number }>(
    'UPDATE hikers SET track_start = now(), last_transmission = now() WHERE id = $1 AND track IS NOT NULL RETURNING id',
    [id]
  );
  if (rows.length === 0) return res.status(400).json({ error: 'אין מסלול מוגדר או שהמטייל לא נמצא' });
  return res.json({ ok: true });
}));

// POST /api/hikers/:id/checkin — שיתוף מיקום חי (מעדכן מיקום + זמן צ'ק-אין).
hikersRouter.post('/:id/checkin', ah(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(400).json({ error: 'מזהה מטייל לא תקין' });
  const { lat, lon } = req.body ?? {};
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return res.status(400).json({ error: 'נדרשות קואורדינטות' });
  }
  const rows = await query<{ id: number }>(
    'UPDATE hikers SET lat = $1, lon = $2, last_transmission = now() WHERE id = $3 RETURNING id',
    [lat, lon, id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'מטייל לא נמצא' });
  return res.json({ ok: true });
}));

// POST /api/hikers/:id/sos — כפתור מצוקה.
// אם המטייל סימן מיקום מדויק על המפה (lat/lon בגוף) — משתמשים בו ישירות.
// אחרת — מעריכים את מיקומו (dead-reckoning) עבור מצב שבו אינו יכול לסמן.
hikersRouter.post('/:id/sos', ah(async (req, res) => {
  const hikerId = parseId(req.params.id);
  if (hikerId === null) return res.status(400).json({ error: 'מזהה מטייל לא תקין' });
  try {
    const { lat, lon } = req.body ?? {};
    const manual = typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon);

    const [h] = await query<HikerRow>('SELECT * FROM hikers WHERE id = $1', [hikerId]);
    if (!h) return res.status(404).json({ error: 'מטייל לא נמצא' });
    if (!manual && h.lat === null && (!h.track || h.track.length === 0)) {
      return res.status(400).json({ error: 'אין מספיק מידע למיקום — סמנו על המפה, בצעו צ׳ק-אין, או הגדירו מסלול' });
    }

    // מיקום מדויק שסומן על המפה, או מיקום מוערך.
    const est = manual
      ? { lat, lon, estimated: false, ageSeconds: 0, uncertaintyMeters: 0, manual: true }
      : { ...estimatePosition(
            { lat: h.lat ?? h.track![0].lat, lon: h.lon ?? h.track![0].lon, last_transmission: h.last_transmission, track: h.track, track_start: h.track_start, track_speed_kmh: h.track_speed_kmh },
            Date.now()
          ), manual: false };

    // אם סומן מיקום מדויק — מעדכנים אותו גם כעמדה הידועה האחרונה של המטייל.
    if (manual) await query('UPDATE hikers SET lat = $1, lon = $2, last_transmission = now() WHERE id = $3', [lat, lon, h.id]);

    // מזעיקים אירוע במיקום — geo-fencing ידרג מתנדבים עם דפיברילטור סביבו.
    const incident = await createIncident({
      lat: est.lat, lon: est.lon, source: 'hiker',
      meta: { hikerId: h.id, hikerName: h.first_name, hikerPhone: h.phone, hikerEstimated: est.estimated, hikerUncertaintyMeters: est.uncertaintyMeters },
    });

    await query("UPDATE hikers SET status = 'sos' WHERE id = $1", [h.id]);
    // המטייל רואה מי בא לעזור, אבל לא את מספר הטלפון שלו — זה שייך למוקד.
    return res.status(201).json({ estimate: est, incident: redactContact(incident) });
  } catch (err) {
    console.error('שגיאת SOS:', err);
    return res.status(500).json({ error: 'שליחת ה-SOS נכשלה' });
  }
}));

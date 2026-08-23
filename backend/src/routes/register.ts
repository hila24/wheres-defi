// נתיב הרישום הציבורי — ללא סיסמה. אוכף את כללי הזכאות ואת שדות החובה.
import { Router } from 'express';
import ngeohash from 'ngeohash';
import { query } from '../db/postgres.js';
import { ah } from '../middleware/asyncHandler.js';

export const registerRouter = Router();

// שלוש הקטגוריות הזכאיות בלבד — תואם ל-CHECK במסד הנתונים.
const VALID_CATEGORIES = ['defib_with_lora', 'defib_no_lora', 'lora_only'] as const;
type Category = (typeof VALID_CATEGORIES)[number];

// POST /api/register — יוצר משתמש, ואם הוא בעל דפיברילטור — גם רשומת מכשיר.
registerRouter.post('/', ah(async (req, res) => {
  const { firstName, lastName, phone, category, loraId, lat, lon, track, trackSpeedKmh, alertRadiusM } = req.body ?? {};

  // אכיפת שדות חובה: שם פרטי + נייד.
  if (!firstName || !phone) {
    return res.status(400).json({ error: 'שם פרטי ומספר נייד הם שדות חובה' });
  }
  // אכיפת זכאות: הקטגוריה חייבת להיות אחת מהשלוש.
  if (!VALID_CATEGORIES.includes(category)) {
    return res.status(400).json({ error: 'קטגוריה לא חוקית' });
  }
  const cat = category as Category;
  // מי שקטגוריתו כוללת לורה — חייב לספק מזהה LoRa.
  if ((cat === 'defib_with_lora' || cat === 'lora_only') && !loraId) {
    return res.status(400).json({ error: 'עבור מכשיר עם LoRa נדרש מזהה LoRa' });
  }

  // try/catch: Express 4 לא מעביר שגיאות async ל-middleware השגיאות, לכן תופסים כאן ומחזירים JSON נקי
  // במקום להשאיר את הבקשה תלויה (או להסתמך על רשת הביטחון שרק מונעת קריסה).
  try {
    // יוצרים את המשתמש ומחזירים את ה-id שנוצר.
    const [user] = await query<{ id: number }>(
      'INSERT INTO users (first_name, last_name, phone, category) VALUES ($1,$2,$3,$4) RETURNING id',
      [firstName, lastName || null, phone, cat]
    );

    // בעל דפיברילטור (עם או בלי לורה) → יוצרים גם רשומת מכשיר.
    // "lora_only" הוא מגביר-רשת בלבד ואינו נושא דפיברילטור, לכן לא נוצרת לו רשומה כזו.
    if (cat === 'defib_with_lora' || cat === 'defib_no_lora') {
      const hasLora = cat === 'defib_with_lora';

      // מסלול מתוכנן: מערך נקודות [{lat,lon}]. הנקודה הראשונה = מיקום ההתחלה של המכשיר.
      const hasTrack = Array.isArray(track) && track.length >= 2;
      const startPoint = Array.isArray(track) && track.length >= 1 ? track[0] : null;

      // מיקום המכשיר: מנקודת ההתחלה של המסלול, אחרת מהשדות המפורשים, אחרת מרכז הארץ.
      const dLat = startPoint ? startPoint.lat : typeof lat === 'number' ? lat : 32.0853;
      const dLon = startPoint ? startPoint.lon : typeof lon === 'number' ? lon : 34.7818;
      const geohash = ngeohash.encode(dLat, dLon, 7); // דיוק ~150 מ'

      // שדות ה-dead-reckoning: אם הוגדר מסלול, שומרים אותו + שעת יציאה (עכשיו) + מהירות.
      // כל שדה בפרמטר נפרד עם המרת טיפוס מפורשת ($9::jsonb) כדי שלא תיווצר עמימות טיפוסים ב-Postgres.
      const trackJson = hasTrack ? JSON.stringify(track) : null;
      const trackStart = hasTrack ? new Date().toISOString() : null;
      const trackSpeed = hasTrack ? (typeof trackSpeedKmh === 'number' ? trackSpeedKmh : 15) : null;

      // רדיוס אישי: מאיזה מרחק המתנדב מוכן לקבל קריאות. מספר חיובי בלבד, אחרת NULL (ללא הגבלה אישית).
      const alertRadius = typeof alertRadiusM === 'number' && alertRadiusM > 0 ? Math.round(alertRadiusM) : null;

      await query(
        `INSERT INTO defibrillators
          (owner_id, label, has_lora, lora_id, lat, lon, geohash, battery_pct, track, track_start, track_speed_kmh, alert_radius_m)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::timestamptz,$11,$12)`,
        [user.id, `${firstName} — דפיברילטור נייד`, hasLora, hasLora ? loraId : null, dLat, dLon, geohash, hasLora ? 100 : null, trackJson, trackStart, trackSpeed, alertRadius]
      );
    }

    return res.status(201).json({ ok: true, userId: user.id });
  } catch (err) {
    console.error('שגיאת רישום:', err);
    return res.status(500).json({ error: 'הרישום נכשל — נסו שוב' });
  }
}));

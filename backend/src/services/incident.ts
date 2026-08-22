// שירות מרכזי ליצירת אירוע מצוקה — משותף ל-2 מקורות:
//  (1) לחיצה ידנית על המפה (POST /api/incidents)
//  (2) כפתור SOS של מטייל (POST /api/hikers/:id/sos)
// כך הלוגיקה (geo-fencing → מתנדב → מסלול → התראה → שידור) נכתבת פעם אחת בלבד.
import { getDb, collections } from '../db/mongo.js';
import { findNearby } from './geofencing.js';
import { getBikeRoute } from './routing.js';
import { getSettings } from './settings.js';
import { emit } from '../realtime.js';

export interface CreateIncidentInput {
  lat: number;
  lon: number;
  radiusMeters?: number;              // אם לא סופק — נלקח מהגדרות הסימולטור
  source?: 'manual' | 'hiker';        // מקור הקריאה (למעקב)
  meta?: Record<string, unknown>;     // מידע נוסף (למשל hikerId, hikerName)
}

// גבולות הרדיוס. הקלט מגיע מהלקוח, ובלי תקרה רדיוס של 999999999 היה מייצר
// bounding-box שמכסה את העולם; רדיוס שלילי היה מייצר תיבה הפוכה שמחזירה "לא נמצא מתנדב"
// בלי להסביר למה. שני הערכים נבחרו כטווח שיש לו משמעות מבצעית.
export const MIN_RADIUS_M = 100;
export const MAX_RADIUS_M = 50_000;

export function clampRadius(value: number): number {
  return Math.min(Math.max(Math.round(value), MIN_RADIUS_M), MAX_RADIUS_M);
}

export async function createIncident(input: CreateIncidentInput) {
  const { lat, lon, source = 'manual', meta = {} } = input;
  const requested = typeof input.radiusMeters === 'number' && Number.isFinite(input.radiusMeters)
    ? input.radiusMeters
    : (await getSettings()).radiusMeters;
  const radius = clampRadius(requested);

  // שלב 1 — geo-fencing: שליפת מתנדבים ברדיוס (ממויין לפי מרחק).
  const nearby = await findNearby(lat, lon, radius);
  // שלב 2 — המתנדב הקרוב ביותר.
  const chosen = nearby[0] ?? null;

  // שלב 3 — מסלול אופניים מהמיקום המשוער של המתנדב אל הזירה.
  const route = chosen
    ? await getBikeRoute({ lat: chosen.estimate.lat, lon: chosen.estimate.lon }, { lat, lon })
    : null;

  // שלב 4 — שמירת האירוע ב-MongoDB (מסמך גמיש).
  const incidentDoc = {
    createdAt: new Date(),
    location: { lat, lon },
    radiusMeters: radius,
    respondersFound: nearby.length,
    chosenDefibId: chosen?.id ?? null,
    source,
    ...meta,
    status: 'open' as const,
  };
  const { insertedId } = await getDb().collection(collections.incidents).insertOne(incidentDoc);

  // שלב 5 — התראה היברידית מדומה: Push לסלולר + LoRa downlink (צפצוף/הבהוב).
  const alertChannels = chosen
    ? {
        push: { sent: true, to: chosen.owner_phone },
        loraDownlink: { sent: chosen.has_lora, note: chosen.has_lora ? 'צפצוף + הבהוב הופעלו' : 'אין לורה למכשיר זה' },
      }
    : null;

  const payload = {
    incidentId: insertedId.toString(),
    location: { lat, lon },
    radiusMeters: radius,
    source,
    ...meta,
    nearby,
    chosen,
    route,
    alertChannels,
  };

  // שלב 6 — שידור בזמן אמת לכל הלקוחות המחוברים (מפת המוקד, אפליקציית המתנדב).
  // io.emit הוא שידור *לכל* מי שמחובר — כולל אפליקציית המטייל וכל דפדפן אנונימי.
  // לכן המטען המשודר עובר צנזור: אין בו מספרי טלפון. מי שצריך אותם (המוקד)
  // מקבל אותם בתשובת ה-HTTP, ורק אם הזדהה.
  emit('incident:new', redactContact(payload));
  return payload;
}

// מסיר פרטי קשר ממטען האירוע. מחזיר אובייקט חדש — לא נוגע במקור.
// שים לב לשלושת המקומות שבהם טלפון מסתתר במטען: המתנדב הנבחר, כל אחד מהמתנדבים
// ברדיוס, ו-alertChannels.push.to (היעד שאליו "נשלחה" ההתראה) — הקל ביותר לפספס.
export function redactContact<T extends Record<string, unknown>>(payload: T): T {
  const strip = (n: Record<string, unknown> | null) =>
    n ? { ...n, owner_phone: undefined } : n;

  const channels = payload.alertChannels as { push?: Record<string, unknown> } | null | undefined;
  const redactedChannels = channels
    ? { ...channels, push: channels.push ? { ...channels.push, to: undefined } : channels.push }
    : channels;

  return {
    ...payload,
    hikerPhone: undefined,
    chosen: strip(payload.chosen as Record<string, unknown> | null),
    nearby: Array.isArray(payload.nearby)
      ? (payload.nearby as Record<string, unknown>[]).map((n) => strip(n))
      : payload.nearby,
    alertChannels: redactedChannels,
  } as T;
}

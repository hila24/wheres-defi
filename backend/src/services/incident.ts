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

export async function createIncident(input: CreateIncidentInput) {
  const { lat, lon, source = 'manual', meta = {} } = input;
  const radius = typeof input.radiusMeters === 'number' ? input.radiusMeters : (await getSettings()).radiusMeters;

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
  emit('incident:new', payload);
  return payload;
}

// חיבור ל-MongoDB באמצעות ה-driver הרשמי (ללא Mongoose) — כדי שכל פעולה תהיה מפורשת.
import { MongoClient, Db } from 'mongodb';
import { config } from '../config.js';

// יוצרים לקוח יחיד לכל התהליך.
const client = new MongoClient(config.mongo.uri);

let db: Db | null = null;

// מתחברים פעם אחת בעליית השרת. אם נקרא שוב — מחזיר את אותו חיבור.
export async function connectMongo(): Promise<Db> {
  if (db) return db;
  await client.connect();
  db = client.db(config.mongo.db);
  return db;
}

// גישה נוחה לאוספים (collections) לאחר שהחיבור הוקם.
// אם נקרא לפני connectMongo — נזרוק שגיאה ברורה במקום להיכשל בשקט.
export function getDb(): Db {
  if (!db) throw new Error('MongoDB not connected yet — call connectMongo() first');
  return db;
}

// שמות האוספים במקום אחד כדי למנוע שגיאות כתיב מפוזרות בקוד.
export const collections = {
  incidents: 'incidents', // קריאות מצוקה
  telemetry: 'telemetry', // "ציוצי" LoRa (uplinks) לאורך זמן
  marketing: 'marketing_pages', // תוכן דפי השיווק שהאדמין עורך
  settings: 'settings', // הגדרות סימולטור (למשל רדיוס ברירת מחדל)
};

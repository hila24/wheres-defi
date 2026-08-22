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

// האם החיבור קיים? מאפשר לשרת להמשיך לעבוד גם כש-Mongo לא זמין,
// ולנתיבים שתלויים בו להחזיר 503 מסודר במקום להפיל את הבקשה.
export function mongoReady(): boolean {
  return db !== null;
}

// מנסה להתחבר שוב ברקע כל 30 שניות, עד שמצליח.
// כך שחזור של הקלאסטר לא דורש הפעלה מחדש של השרת.
export function retryMongoInBackground(): void {
  const timer = setInterval(async () => {
    if (db) return clearInterval(timer);
    try {
      await connectMongo();
      console.log('✅ MongoDB התחבר (ניסיון חוזר ברקע)');
      clearInterval(timer);
    } catch {
      /* עוד לא זמין — ננסה שוב בעוד 30 שניות */
    }
  }, 30_000);
  timer.unref();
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

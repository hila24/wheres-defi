// ניהול הגדרות הסימולטור (נשמרות ב-MongoDB כמסמך יחיד).
// כרגע ההגדרה המרכזית היא רדיוס ה-geo-fencing שהאדמין יכול לשנות.
import { getDb, collections } from '../db/mongo.js';

export interface SimulatorSettings {
  _id: 'simulator';
  radiusMeters: number; // רדיוס ברירת מחדל לחיפוש מתנדבים
}

const DEFAULTS: SimulatorSettings = { _id: 'simulator', radiusMeters: 3000 };

// מחזיר את ההגדרות; אם עדיין לא נשמרו — מחזיר ברירות מחדל.
export async function getSettings(): Promise<SimulatorSettings> {
  const doc = await getDb().collection<SimulatorSettings>(collections.settings).findOne({ _id: 'simulator' });
  return doc ?? DEFAULTS;
}

// מעדכן את הרדיוס (upsert — יוצר את המסמך אם אינו קיים).
export async function setRadius(radiusMeters: number): Promise<SimulatorSettings> {
  await getDb()
    .collection<SimulatorSettings>(collections.settings)
    .updateOne({ _id: 'simulator' }, { $set: { radiusMeters } }, { upsert: true });
  return { _id: 'simulator', radiusMeters };
}

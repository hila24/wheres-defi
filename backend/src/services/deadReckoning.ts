// בונוס 1 — הערכת מיקום מתנדב כשאין שידור חי (Dead-reckoning).
// אם למכשיר יש טרק מתוכנן + שעת יציאה + מהירות, אפשר להעריך היכן הוא נמצא כרגע
// לפי המרחק שהיה אמור לעבור = מהירות × זמן שחלף.
import { pointAlongPath, haversineMeters } from './geo.js';

// כמה שניות "טריות" נחשבת עמדה חיה. מעבר לזה — נשתמש בהערכה.
const FRESH_WINDOW_MS = 2 * 60 * 1000; // 2 דקות

export interface DefibForEstimate {
  lat: number;
  lon: number;
  last_transmission: string | Date;
  track: { lat: number; lon: number }[] | null;
  track_start: string | Date | null;
  track_speed_kmh: number | null;
}

export interface PositionEstimate {
  lat: number;
  lon: number;
  estimated: boolean;      // true = מיקום מוערך, false = שידור חי
  ageSeconds: number;      // כמה זמן עבר מהשידור האחרון
  uncertaintyMeters: number; // רדיוס הילת אי-הוודאות למפה
}

// מעריך את מיקומו הנוכחי של מכשיר, ומחזיר גם רדיוס אי-ודאות לציור על המפה.
export function estimatePosition(d: DefibForEstimate, now: number): PositionEstimate {
  const lastMs = new Date(d.last_transmission).getTime();
  const ageMs = Math.max(0, now - lastMs);
  const ageSeconds = Math.round(ageMs / 1000);

  // אי-הוודאות גדלה עם הזמן: ~1 מטר לכל 2 שניות ללא שידור (קבוע הדגמה).
  const uncertaintyMeters = Math.round(ageMs / 2000);

  // עמדה טרייה — מחזירים כפי שהיא.
  if (ageMs <= FRESH_WINDOW_MS) {
    return { lat: d.lat, lon: d.lon, estimated: false, ageSeconds, uncertaintyMeters };
  }

  // אין מספיק מידע לטרק — נשארים עם העמדה האחרונה (אבל מסומנת כמוערכת/ישנה).
  if (!d.track || d.track.length < 2 || !d.track_start || !d.track_speed_kmh) {
    return { lat: d.lat, lon: d.lon, estimated: true, ageSeconds, uncertaintyMeters };
  }

  // מחשבים מרחק משוער שנסע מאז תחילת הטרק, ומוצאים את הנקודה על המסלול.
  const elapsedH = (now - new Date(d.track_start).getTime()) / 3_600_000; // שעות
  const distanceMeters = Math.max(0, d.track_speed_kmh * 1000 * elapsedH);
  const p = pointAlongPath(d.track, distanceMeters);
  return { lat: p.lat, lon: p.lon, estimated: true, ageSeconds, uncertaintyMeters };
}

// עזר לניפוי: מרחק בין הערכה לעמדה האחרונה (כמה "זזנו" בהערכה).
export function estimateDrift(d: DefibForEstimate, est: PositionEstimate): number {
  return Math.round(haversineMeters(d.lat, d.lon, est.lat, est.lon));
}

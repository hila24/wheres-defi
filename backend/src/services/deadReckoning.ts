// בונוס 1 — הערכת מיקום כשאין שידור חי (Dead-reckoning).
// הרעיון: אם למכשיר יש טרק מתוכנן + מהירות, אפשר להעריך היכן הוא נמצא כרגע —
// אבל *מתוך* המיקום הידוע האחרון, ולא מתחילת המסלול.
//
// למה זה קריטי: כל צ'ק-אין של מטייל וכל ציוץ LoRa של מתנדב מעדכנים lat/lon + last_transmission.
// גרסה שמחשבת "מהירות × הזמן שחלף מהיציאה" מתעלמת מהעדכונים האלה לגמרי — מטייל שסטה מהמסלול
// ועשה צ'ק-אין היה מקבל מתנדב לנקודה אחרת לגמרי, ומתנדב שמצייץ כל 5 דקות היה "נתקע"
// בקצה המסלול שלו לתמיד. לכן העוגן הוא last_transmission.
import { pointAlongPath, projectOntoPath, pathLengthMeters, haversineMeters } from './geo.js';

// כמה שניות "טריות" נחשבת עמדה חיה. מעבר לזה — נשתמש בהערכה.
const FRESH_WINDOW_MS = 2 * 60 * 1000; // 2 דקות

// אם המיקום הידוע רחוק מהמסלול יותר מזה, המטייל/המתנדב כבר לא באמת עליו —
// עדיף להישאר עם העמדה הידועה מאשר "להחזיר" אותו למסלול שהוא נטש.
const MAX_OFF_TRACK_M = 1500;

// תקרת אי-ודאות. הנוסחה "מטר לכל 2 שניות שקט" הגיונית לשעות, אבל על מכשיר
// ששידר לפני שבועות היא מייצרת ±2,000 ק"מ — הילה שמכסה את חצי המזרח התיכון
// ולא אומרת שום דבר. מעל התקרה המיקום פשוט לא ידוע, ואין טעם להמשיך לנפח את העיגול.
const MAX_UNCERTAINTY_M = 20_000;

// מגביל את אי-הוודאות לתחום שיש בו משמעות מבצעית.
const capUncertainty = (m: number) => Math.min(Math.round(m), MAX_UNCERTAINTY_M);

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
  const timeUncertainty = capUncertainty(ageMs / 2000);

  // עמדה טרייה — מחזירים כפי שהיא.
  if (ageMs <= FRESH_WINDOW_MS) {
    return { lat: d.lat, lon: d.lon, estimated: false, ageSeconds, uncertaintyMeters: timeUncertainty };
  }

  // אין מספיק מידע לטרק — נשארים עם העמדה האחרונה (אבל מסומנת כמוערכת/ישנה).
  if (!d.track || d.track.length < 2 || !d.track_speed_kmh || d.track_speed_kmh <= 0) {
    return { lat: d.lat, lon: d.lon, estimated: true, ageSeconds, uncertaintyMeters: timeUncertainty };
  }

  // עוד לא יצא לדרך (שעת יציאה עתידית) — הוא בנקודת ההתחלה.
  if (d.track_start && now < new Date(d.track_start).getTime()) {
    return { lat: d.track[0].lat, lon: d.track[0].lon, estimated: true, ageSeconds, uncertaintyMeters: timeUncertainty };
  }

  // מעגנים את ההערכה במיקום הידוע: מוצאים את הנקודה על המסלול הקרובה אליו.
  const anchor = projectOntoPath(d.track, { lat: d.lat, lon: d.lon });

  // סטה מהמסלול מדי — ההערכה תזיק יותר משתועיל. נשארים עם העמדה הידועה.
  if (anchor.offTrackMeters > MAX_OFF_TRACK_M) {
    return { lat: d.lat, lon: d.lon, estimated: true, ageSeconds, uncertaintyMeters: timeUncertainty };
  }

  // מתקדמים לאורך המסלול מהעוגן — לפי הזמן שחלף מהשידור האחרון (ולא מהיציאה).
  const elapsedH = ageMs / 3_600_000;
  const travelled = d.track_speed_kmh * 1000 * elapsedH;
  const total = pathLengthMeters(d.track);
  const target = Math.min(anchor.distanceAlong + travelled, total); // לא עוברים את סוף המסלול
  const p = pointAlongPath(d.track, target);

  // אי-הוודאות חייבת לשקף גם את גודל הניחוש: מי שהוזז 4 ק"מ על סמך הנחת מהירות
  // לא יכול לדווח על ±150 מ'. לכן רצפה של 25% מהמרחק שההערכה "הזיזה" אותו,
  // ותוספת של הסטייה מהמסלול (אם הוא לא בדיוק עליו).
  const uncertaintyMeters = capUncertainty(
    Math.max(timeUncertainty, (target - anchor.distanceAlong) * 0.25) + anchor.offTrackMeters
  );

  return { lat: p.lat, lon: p.lon, estimated: true, ageSeconds, uncertaintyMeters };
}

// עזר לניפוי: מרחק בין הערכה לעמדה האחרונה (כמה "זזנו" בהערכה).
export function estimateDrift(d: DefibForEstimate, est: PositionEstimate): number {
  return Math.round(haversineMeters(d.lat, d.lon, est.lat, est.lon));
}

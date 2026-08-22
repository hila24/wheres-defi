// פונקציות גאומטריה טהורות (בלי DB) — ניתנות לבדיקה ולהסבר בפני עצמן.

const EARTH_RADIUS_M = 6_371_000; // רדיוס כדור הארץ במטרים
const M_PER_DEG_LAT = 111_320;    // מטרים במעלת קו רוחב אחת (קבוע בקירוב)

const toRad = (deg: number) => (deg * Math.PI) / 180;

// מרחק Haversine בין שתי נקודות (מטרים) — המרחק "האווירי" על פני כדור.
export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// תיבה מלבנית סביב נקודה — ה-pre-filter של ה-geo-fencing (בונוס 2).
// המרה של רדיוס במטרים למעלות: קו רוחב קבוע, קו אורך מתכווץ עם cos(lat).
export function boundingBox(lat: number, lon: number, radiusMeters: number) {
  const latDelta = radiusMeters / M_PER_DEG_LAT;
  const lonDelta = radiusMeters / (M_PER_DEG_LAT * Math.cos(toRad(lat)));
  return {
    minLat: lat - latDelta,
    maxLat: lat + latDelta,
    minLon: lon - lonDelta,
    maxLon: lon + lonDelta,
  };
}

// אורך מסלול מלא (מטרים) — סכום כל הקטעים.
export function pathLengthMeters(path: { lat: number; lon: number }[]): number {
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    total += haversineMeters(path[i].lat, path[i].lon, path[i + 1].lat, path[i + 1].lon);
  }
  return total;
}

// היטל נקודה על המסלול: מחזיר כמה מטרים לאורך המסלול נמצאת הנקודה הקרובה ביותר לנקודה הנתונה,
// וכמה היא רחוקה ממנו בקו אווירי. זו נקודת העיגון של ה-dead-reckoning: מהמיקום הידוע האחרון
// ממשיכים קדימה, במקום לחשב מחדש מתחילת המסלול (מה שהיה זורק כל צ'ק-אין וכל ציוץ).
// החישוב מקומי (עד קילומטרים בודדים), ולכן מותר לעבוד במטרים על מישור מקומי.
export function projectOntoPath(
  path: { lat: number; lon: number }[],
  point: { lat: number; lon: number }
): { distanceAlong: number; offTrackMeters: number } {
  if (path.length === 0) return { distanceAlong: 0, offTrackMeters: 0 };
  if (path.length === 1) {
    return { distanceAlong: 0, offTrackMeters: haversineMeters(path[0].lat, path[0].lon, point.lat, point.lon) };
  }

  // המרה למטרים סביב הנקודה הנבדקת (x=מזרח, y=צפון).
  const mPerDegLon = M_PER_DEG_LAT * Math.cos(toRad(point.lat));
  const toXY = (p: { lat: number; lon: number }) => ({
    x: (p.lon - point.lon) * mPerDegLon,
    y: (p.lat - point.lat) * M_PER_DEG_LAT,
  });

  const target = { x: 0, y: 0 }; // הנקודה עצמה היא הראשית
  let best = { distanceAlong: 0, offTrackMeters: Infinity };
  let travelled = 0;

  for (let i = 0; i < path.length - 1; i++) {
    const a = toXY(path[i]);
    const b = toXY(path[i + 1]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen === 0) continue;

    // t = מיקום ההיטל על הקטע, מוגבל ל-[0,1] כדי להישאר בתוך הקטע.
    const tRaw = ((target.x - a.x) * dx + (target.y - a.y) * dy) / (segLen * segLen);
    const t = Math.min(1, Math.max(0, tRaw));
    const off = Math.hypot(a.x + dx * t - target.x, a.y + dy * t - target.y);

    if (off < best.offTrackMeters) {
      best = { distanceAlong: travelled + segLen * t, offTrackMeters: off };
    }
    travelled += segLen;
  }

  return best;
}

// נקודה על מסלול (polyline) במרחק מצטבר נתון — הלב של ה-dead-reckoning (בונוס 1).
// "הולכים" לאורך קטעי המסלול עד שהמרחק המצטבר מגיע ל-distanceMeters, ואז מיישרים
// בתוך הקטע האחרון. אם המרחק עולה על אורך המסלול — מחזירים את נקודת הסיום.
export function pointAlongPath(
  path: { lat: number; lon: number }[],
  distanceMeters: number
): { lat: number; lon: number } {
  if (path.length === 0) throw new Error('מסלול ריק');
  if (path.length === 1 || distanceMeters <= 0) return path[0];

  let remaining = distanceMeters;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const segLen = haversineMeters(a.lat, a.lon, b.lat, b.lon);
    if (remaining <= segLen) {
      // אינטרפולציה לינארית בתוך הקטע (מספיק מדויק לטווחים קצרים).
      const t = segLen === 0 ? 0 : remaining / segLen;
      return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
    }
    remaining -= segLen;
  }
  return path[path.length - 1]; // עברנו את סוף המסלול
}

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

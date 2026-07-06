// שירות ה-geo-fencing: בהינתן קריאת מצוקה, שולף את הדפיברילטורים הקרובים.
// בונוס 2: pre-filter של bounding-box (מנצל אינדקס על lat/lon) לפני חישוב Haversine מדויק.
import { query } from '../db/postgres.js';
import { boundingBox } from './geo.js';
import { estimatePosition, PositionEstimate } from './deadReckoning.js';

export interface NearbyDefib {
  id: number;
  label: string | null;
  owner_first_name: string;
  owner_phone: string;
  has_lora: boolean;
  battery_pct: number | null;
  is_working: boolean;
  last_transmission: string;
  lat: number;              // עמדה גולמית אחרונה
  lon: number;
  alert_radius_m: number | null; // רדיוס אישי שהוגדר (NULL = ללא הגבלה אישית)
  distance_m: number;       // מרחק אווירי ממקור המצוקה
  estimate: PositionEstimate; // מיקום מוערך + אי-ודאות (dead-reckoning)
}

// שאילתת ה-geo-fencing. שים לב:
//  1. ה-WHERE עם lat/lon BETWEEN הוא ה-pre-filter המנצל את האינדקסים (בונוס 2).
//  2. distance_m מחושב ב-SQL עם נוסחת Haversine; ה-least/greatest מונעים שגיאת תחום ל-acos.
//  3. מסננים distance_m <= radius בשכבה החיצונית (אי אפשר להשתמש ב-alias ישירות ב-WHERE).
const SQL = `
SELECT * FROM (
  SELECT
    d.id, d.label, d.has_lora, d.battery_pct, d.is_working, d.last_transmission,
    d.lat, d.lon, d.track, d.track_start, d.track_speed_kmh, d.alert_radius_m,
    u.first_name AS owner_first_name, u.phone AS owner_phone,
    ( 6371000 * acos( least(1, greatest(-1,
        cos(radians($1)) * cos(radians(d.lat)) * cos(radians(d.lon) - radians($2))
        + sin(radians($1)) * sin(radians(d.lat))
    ))) ) AS distance_m
  FROM defibrillators d
  JOIN users u ON u.id = d.owner_id
  WHERE d.is_working = true
    AND d.is_benchmark = false
    AND d.lat BETWEEN $3 AND $4
    AND d.lon BETWEEN $5 AND $6
) t
-- מסננים גם לפי הרדיוס הגלובלי ($7) וגם לפי הרדיוס האישי של המתנדב (אם הוגדר).
-- alert_radius_m = NULL פירושו שהמתנדב לא הגביל, ואז חל רק הרדיוס הגלובלי.
WHERE t.distance_m <= $7
  AND (t.alert_radius_m IS NULL OR t.distance_m <= t.alert_radius_m)
ORDER BY t.distance_m ASC
LIMIT $8;
`;

interface Row {
  id: number;
  label: string | null;
  has_lora: boolean;
  battery_pct: number | null;
  is_working: boolean;
  last_transmission: string;
  lat: number;
  lon: number;
  track: { lat: number; lon: number }[] | null;
  track_start: string | null;
  track_speed_kmh: number | null;
  alert_radius_m: number | null;
  owner_first_name: string;
  owner_phone: string;
  distance_m: number;
}

export async function findNearby(
  lat: number,
  lon: number,
  radiusMeters: number,
  limit = 25
): Promise<NearbyDefib[]> {
  const box = boundingBox(lat, lon, radiusMeters);
  const rows = await query<Row>(SQL, [
    lat, lon, box.minLat, box.maxLat, box.minLon, box.maxLon, radiusMeters, limit,
  ]);

  const now = Date.now();
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    owner_first_name: r.owner_first_name,
    owner_phone: r.owner_phone,
    has_lora: r.has_lora,
    battery_pct: r.battery_pct,
    is_working: r.is_working,
    last_transmission: r.last_transmission,
    lat: r.lat,
    lon: r.lon,
    alert_radius_m: r.alert_radius_m,
    distance_m: Math.round(r.distance_m),
    // מחשבים הערכת מיקום + אי-ודאות לכל מכשיר (בונוס 1).
    estimate: estimatePosition(
      {
        lat: r.lat,
        lon: r.lon,
        last_transmission: r.last_transmission,
        track: r.track,
        track_start: r.track_start,
        track_speed_kmh: r.track_speed_kmh,
      },
      now
    ),
  }));
}

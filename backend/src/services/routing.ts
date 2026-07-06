// שירות ניתוב — מחזיר מסלול הגעה בשבילי אופניים (ולא קו אווירי) בעזרת OpenRouteService.
// אם אין מפתח API או שהקריאה נכשלת — נופלים בחן לקו ישר, כדי שההדגמה לעולם לא תישבר.
import { config } from '../config.js';
import { haversineMeters } from './geo.js';

export interface RouteResult {
  coordinates: [number, number][]; // רשימת [lat, lon] לציור על המפה
  distanceMeters: number;
  durationSeconds: number;
  source: 'ors' | 'straight-line'; // מאיפה הגיע המסלול (שקיפות להדגמה)
}

// ORS מקבל ומחזיר קואורדינטות בסדר [lon, lat] (GeoJSON), לכן נהפוך בכניסה וביציאה.
export async function getBikeRoute(
  from: { lat: number; lon: number },
  to: { lat: number; lon: number }
): Promise<RouteResult> {
  // ללא מפתח — מחזירים קו ישר עם אומדן זמן לפי מהירות רכיבה ממוצעת (~16 קמ"ש).
  if (!config.ors.apiKey) {
    return straightLine(from, to);
  }

  try {
    const url = 'https://api.openrouteservice.org/v2/directions/cycling-regular/geojson';
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: config.ors.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        coordinates: [
          [from.lon, from.lat],
          [to.lon, to.lat],
        ],
      }),
    });
    if (!res.ok) throw new Error(`ORS status ${res.status}`);
    const data = (await res.json()) as any;
    const feature = data.features?.[0];
    if (!feature) throw new Error('ORS ללא מסלול');

    // הופכים [lon,lat] -> [lat,lon] עבור Leaflet.
    const coordinates: [number, number][] = feature.geometry.coordinates.map(
      (c: [number, number]) => [c[1], c[0]]
    );
    const summary = feature.properties.summary;
    return {
      coordinates,
      distanceMeters: Math.round(summary.distance),
      durationSeconds: Math.round(summary.duration),
      source: 'ors',
    };
  } catch (err) {
    console.warn('⚠️  ORS נכשל, נופלים לקו ישר:', (err as Error).message);
    return straightLine(from, to);
  }
}

// גיבוי: קו ישר בין שתי הנקודות + אומדן זמן בקירוב.
function straightLine(from: { lat: number; lon: number }, to: { lat: number; lon: number }): RouteResult {
  const distanceMeters = Math.round(haversineMeters(from.lat, from.lon, to.lat, to.lon));
  const avgSpeedMps = 16_000 / 3600; // 16 קמ"ש במטר/שנייה
  return {
    coordinates: [
      [from.lat, from.lon],
      [to.lat, to.lon],
    ],
    distanceMeters,
    durationSeconds: Math.round(distanceMeters / avgSpeedMps),
    source: 'straight-line',
  };
}

'use client'; // Leaflet ניגש ל-window, לכן הרכיב חייב לרוץ רק בדפדפן (ייטען דינמית עם ssr:false).
import 'leaflet/dist/leaflet.css';
import { MapContainer, TileLayer, CircleMarker, Circle, Polyline, Popup, useMapEvents } from 'react-leaflet';
import { formatAge } from '@/lib/format';

// טיפוסים משותפים (מגיעים מה-API).
export interface Device {
  id: number; lat: number; lon: number; has_lora: boolean;
  battery_pct: number | null; is_working: boolean; last_transmission: string;
  label: string | null; owner_first_name: string;
  alert_radius_m: number | null; // רדיוס אישי לקבלת קריאות (NULL = ללא הגבלה אישית)
}
export interface Estimate { lat: number; lon: number; estimated: boolean; ageSeconds: number; uncertaintyMeters: number; }
// owner_phone מגיע רק לבקשה שהזדהתה כאדמין; אחרת השרת מצנזר אותו (הגנה על פרטי המתנדבים).
// raw_distance_m הוא המרחק מהעמדה הגולמית — לשקיפות בלבד; הדירוג לפי distance_m (מהמיקום המוערך).
export interface Nearby extends Device { distance_m: number; raw_distance_m?: number; estimate: Estimate; owner_phone?: string | null; }
export interface RouteResult { coordinates: [number, number][]; distanceMeters: number; durationSeconds: number; source: string; }
export interface IncidentResult {
  location: { lat: number; lon: number }; radiusMeters: number;
  nearby: Nearby[]; chosen: Nearby | null; route: RouteResult | null;
}

// רכיב עזר שמאזין ללחיצות על המפה כדי לבחור את מיקום המצוקה.
function ClickPicker({ onPick }: { onPick: (lat: number, lon: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

export default function DistressMap({
  devices, result, onPick,
}: {
  devices: Device[];
  result: IncidentResult | null;
  onPick: (lat: number, lon: number) => void;
}) {
  return (
    <MapContainer center={[32.0853, 34.7818]} zoom={13} style={{ height: '100%', width: '100%' }}>
      {/* אריחי מפה מ-OpenStreetMap (חינם). */}
      <TileLayer
        attribution='&copy; OpenStreetMap'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickPicker onPick={onPick} />

      {/* כל הדפיברילטורים ברקע — כחול=עם לורה, אפור=בלי. */}
      {devices.map((d) => (
        <CircleMarker key={d.id} center={[d.lat, d.lon]} radius={4}
          pathOptions={{ color: d.has_lora ? '#0ea5e9' : '#94a3b8', fillOpacity: 0.6 }}>
          <Popup>
            <b>{d.label ?? d.owner_first_name}</b><br />
            {d.has_lora ? `LoRa · סוללה ${d.battery_pct ?? '—'}%` : 'ללא LoRa'}<br />
            שידור אחרון: {new Date(d.last_transmission).toLocaleTimeString('he-IL')}
          </Popup>
        </CircleMarker>
      ))}

      {result && (
        <>
          {/* מקור המצוקה + מעגל ה-geo-fencing */}
          <Circle center={[result.location.lat, result.location.lon]} radius={result.radiusMeters}
            pathOptions={{ color: '#dc2626', fillOpacity: 0.05, dashArray: '6' }} />
          <CircleMarker center={[result.location.lat, result.location.lon]} radius={9}
            pathOptions={{ color: '#dc2626', fillColor: '#dc2626', fillOpacity: 0.9 }}>
            <Popup>📍 מקור קריאת המצוקה</Popup>
          </CircleMarker>

          {/* מתנדבים ברדיוס */}
          {result.nearby.map((n) => (
            <MarkerForResponder key={n.id} n={n} chosen={result.chosen?.id === n.id} />
          ))}

          {/* מסלול ההגעה של המתנדב הנבחר (בשבילי אופניים / קו ישר) */}
          {result.route && (
            <Polyline positions={result.route.coordinates} pathOptions={{ color: '#16a34a', weight: 5, opacity: 0.8 }} />
          )}
        </>
      )}
    </MapContainer>
  );
}

// מתנדב בודד: אם המיקום מוערך (dead-reckoning) — מציירים גם הילת אי-ודאות וקו מהעמדה האחרונה.
function MarkerForResponder({ n, chosen }: { n: Nearby; chosen: boolean }) {
  const e = n.estimate;
  const color = chosen ? '#16a34a' : e.estimated ? '#f59e0b' : '#334155';
  return (
    <>
      {/* הילת אי-ודאות סביב המיקום המוערך (בונוס 1) */}
      {e.estimated && e.uncertaintyMeters > 0 && (
        <Circle center={[e.lat, e.lon]} radius={e.uncertaintyMeters}
          pathOptions={{ color: '#f59e0b', fillColor: '#f59e0b', fillOpacity: 0.08, dashArray: '4' }} />
      )}
      {/* קו מהעמדה האחרונה למיקום המוערך */}
      {e.estimated && (
        <Polyline positions={[[n.lat, n.lon], [e.lat, e.lon]]} pathOptions={{ color: '#f59e0b', weight: 1, dashArray: '3' }} />
      )}
      <CircleMarker center={[e.lat, e.lon]} radius={chosen ? 9 : 6}
        pathOptions={{ color, fillColor: color, fillOpacity: 0.85 }}>
        <Popup>
          <b>{n.owner_first_name}</b> {chosen && '⭐ נבחר'}<br />
          מרחק אווירי: {n.distance_m} מ׳<br />
          {n.has_lora ? `LoRa · סוללה ${n.battery_pct ?? '—'}%` : 'ללא LoRa (טלפון)'}<br />
          טלפון: {n.owner_phone ?? 'התחברו כאדמין'}<br />
          {e.estimated
            ? <span style={{ color: '#b45309' }}>מיקום מוערך (dead-reckoning) · שידור {formatAge(e.ageSeconds)} · אי-ודאות ±{e.uncertaintyMeters} מ׳</span>
            : <span style={{ color: '#15803d' }}>מיקום חי (שידור טרי)</span>}
        </Popup>
      </CircleMarker>
    </>
  );
}

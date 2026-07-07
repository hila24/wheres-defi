'use client'; // מפת המטייל — Leaflet, ריצה בצד לקוח בלבד.
import 'leaflet/dist/leaflet.css';
import { MapContainer, TileLayer, CircleMarker, Polyline, Popup, useMapEvents } from 'react-leaflet';

export interface Point { lat: number; lon: number; }
export interface Defib { id: number; lat: number; lon: number; has_lora: boolean; owner_first_name: string; }

// מאזין ללחיצה — לצ'ק-אין (עדכון מיקום נוכחי) אם הופעל.
function TapHandler({ onTap }: { onTap?: (lat: number, lon: number) => void }) {
  useMapEvents({ click: (e) => onTap?.(e.latlng.lat, e.latlng.lng) });
  return null;
}

export default function HikerMap({
  track, current, estimate, onTap, devices = [],
}: {
  track: Point[];
  current: Point | null;      // מיקום אחרון ידוע (צ'ק-אין)
  estimate: Point | null;     // מיקום מוערך (אחרי SOS)
  onTap?: (lat: number, lon: number) => void;
  devices?: Defib[];          // דפיברילטורים להצגה (כדי שהמטייל יראה איפה יש עזרה)
}) {
  const center = current ?? track[0] ?? { lat: 32.0853, lon: 34.7818 };
  return (
    <MapContainer center={[center.lat, center.lon]} zoom={12} style={{ height: '100%', width: '100%' }}>
      <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <TapHandler onTap={onTap} />

      {/* דפיברילטורים בסביבה — כדי שהמטייל יראה איפה יש עזרה (כחול=עם LoRa, אפור=בלי) */}
      {devices.map((d) => (
        <CircleMarker key={d.id} center={[d.lat, d.lon]} radius={4}
          pathOptions={{ color: d.has_lora ? '#0ea5e9' : '#94a3b8', fillOpacity: 0.5 }}>
          <Popup>דפיברילטור · {d.owner_first_name}{d.has_lora ? ' · LoRa' : ''}</Popup>
        </CircleMarker>
      ))}

      {/* המסלול המתוכנן */}
      {track.length >= 2 && (
        <Polyline positions={track.map((p) => [p.lat, p.lon])} pathOptions={{ color: '#0ea5e9', weight: 4, dashArray: '6' }} />
      )}
      {/* מיקום אחרון ידוע (כחול) */}
      {current && (
        <CircleMarker center={[current.lat, current.lon]} radius={7} pathOptions={{ color: '#0ea5e9', fillColor: '#0ea5e9', fillOpacity: 0.9 }}>
          <Popup>מיקומך האחרון (צ׳ק-אין)</Popup>
        </CircleMarker>
      )}
      {/* מיקום המצוקה — פין שנועץ על המפה, או המיקום המוערך שנשלח למוקד (אדום) */}
      {estimate && (
        <CircleMarker center={[estimate.lat, estimate.lon]} radius={9} pathOptions={{ color: '#dc2626', fillColor: '#dc2626', fillOpacity: 0.9 }}>
          <Popup>📍 מיקום המצוקה</Popup>
        </CircleMarker>
      )}
    </MapContainer>
  );
}

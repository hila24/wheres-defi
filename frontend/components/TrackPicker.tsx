'use client'; // מפה אינטראקטיבית לבחירת מסלול — Leaflet, ריצה בצד לקוח בלבד.
import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Polyline, useMap, useMapEvents } from 'react-leaflet';

export interface Point { lat: number; lon: number; }

// מאזין ללחיצות על המפה ומוסיף נקודה למסלול.
function ClickAdder({ onAdd }: { onAdd: (p: Point) => void }) {
  useMapEvents({ click: (e) => onAdd({ lat: e.latlng.lat, lon: e.latlng.lng }) });
  return null;
}

// ממרכז את המפה מחדש כשמתקבל מיקום חדש (למשל מה-GPS) — אחרת הסמן
// היה נופל מחוץ למסך אם המשתמש לא בגוש דן.
function Recenter({ center, zoom }: { center?: Point; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView([center.lat, center.lon], zoom);
  }, [center?.lat, center?.lon, zoom, map, center]);
  return null;
}

// רכיב מבוקר: מקבל את רשימת הנקודות מההורה ומדווח על הוספת נקודה.
// center אופציונלי — מיקום שהמפה תתמרכז עליו (ברירת מחדל: גוש דן).
export default function TrackPicker({ points, onAdd, center, zoom = 12 }: {
  points: Point[];
  onAdd: (p: Point) => void;
  center?: Point;
  zoom?: number;
}) {
  return (
    <MapContainer center={[center?.lat ?? 32.0853, center?.lon ?? 34.7818]} zoom={zoom} style={{ height: '100%', width: '100%' }}>
      <Recenter center={center} zoom={zoom} />
      <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <ClickAdder onAdd={onAdd} />

      {/* קו המסלול המתוכנן */}
      {points.length >= 2 && (
        <Polyline positions={points.map((p) => [p.lat, p.lon])} pathOptions={{ color: '#0ea5e9', weight: 4 }} />
      )}
      {/* נקודות: הראשונה (נקודת ההתחלה/המיקום הנוכחי) בירוק, השאר בתכלת */}
      {points.map((p, i) => (
        <CircleMarker key={i} center={[p.lat, p.lon]} radius={i === 0 ? 7 : 5}
          pathOptions={{ color: i === 0 ? '#16a34a' : '#0ea5e9', fillColor: i === 0 ? '#16a34a' : '#0ea5e9', fillOpacity: 0.9 }} />
      ))}
    </MapContainer>
  );
}

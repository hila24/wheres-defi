'use client'; // מפת ניווט לתצוגת המתנדב — Leaflet, לכן ריצה בצד לקוח בלבד.
import 'leaflet/dist/leaflet.css';
import { MapContainer, TileLayer, CircleMarker, Polyline, useMap } from 'react-leaflet';
import { useEffect } from 'react';
import L from 'leaflet';

// רכיב עזר: מתאים את גבולות המפה כך שגם המתנדב וגם היעד ייראו.
function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length >= 2) {
      map.fitBounds(L.latLngBounds(points), { padding: [30, 30] });
    }
  }, [map, points]);
  return null;
}

export default function NavMap({
  from, to, route, offline,
}: {
  from: { lat: number; lon: number };
  to: { lat: number; lon: number };
  route: [number, number][];
  offline: boolean;
}) {
  // נקודות שצריך שייכנסו למסגרת המפה.
  const bounds: [number, number][] = route.length >= 2 ? route : [[from.lat, from.lon], [to.lat, to.lon]];

  // עוטפים ב-div שה-class שלו מתחלף לפי offline. חשוב: props של MapContainer (כולל className)
  // "קפואים" אחרי ה-mount ב-react-leaflet, לכן מחליפים class על ה-wrapper שכן מתרנדר מחדש.
  // במצב אופליין ה-CSS מאפיר רק את שכבת האריחים (הסמנים נשארים צבעוניים) — הדמיית "מפה שמורה מראש".
  return (
    <div className={offline ? 'offline-map' : ''} style={{ height: '100%', width: '100%' }}>
      <MapContainer center={[from.lat, from.lon]} zoom={14} style={{ height: '100%', width: '100%' }} zoomControl={false}>
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds points={bounds} />

        {/* מסלול ההגעה (כמו Waze) */}
        <Polyline positions={route} pathOptions={{ color: '#2563eb', weight: 6, opacity: 0.85 }} />

        {/* מיקום המתנדב (ירוק) והיעד = מקור המצוקה (אדום) */}
        <CircleMarker center={[from.lat, from.lon]} radius={8} pathOptions={{ color: '#16a34a', fillColor: '#16a34a', fillOpacity: 0.9 }} />
        <CircleMarker center={[to.lat, to.lon]} radius={9} pathOptions={{ color: '#dc2626', fillColor: '#dc2626', fillOpacity: 0.9 }} />
      </MapContainer>
    </div>
  );
}

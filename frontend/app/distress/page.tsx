'use client';
import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { io } from 'socket.io-client';
import { api, API_BASE } from '@/lib/api';
import { authFetch, refresh, getToken } from '@/lib/adminAuth';
import type { Device, IncidentResult } from '@/components/DistressMap';
import { formatAge } from '@/lib/format';

// טוענים את המפה דינמית ובלי SSR — Leaflet ניגש ל-window שלא קיים בשרת.
const DistressMap = dynamic(() => import('@/components/DistressMap'), {
  ssr: false,
  loading: () => <div className="h-full grid place-items-center text-slate-400">טוען מפה…</div>,
});

export default function DistressPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [result, setResult] = useState<IncidentResult | null>(null);
  const [pick, setPick] = useState<{ lat: number; lon: number } | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // האם המוקד מזוהה? רק אדמין מזוהה מקבל את מספרי הטלפון של המתנדבים.
  const [isAdmin, setIsAdmin] = useState(false);

  // טוען את כל הדפיברילטורים פעם אחת (רקע המפה).
  useEffect(() => {
    api<Device[]>('/api/devices').then(setDevices).catch((e: Error) => pushLog(`שגיאה בטעינת המכשירים: ${e.message}`));
  }, []);

  // מנסים לשחזר הזדהות אדמין מה-refresh cookie. אם יש — האירועים יחזרו עם פרטי קשר.
  useEffect(() => { refresh().then(setIsAdmin); }, []);

  // מתחבר ל-Socket.IO ומאזין לעדכוני זמן-אמת.
  useEffect(() => {
    const socket = io(API_BASE, { withCredentials: true });
    socket.on('incident:new', (d: IncidentResult & { alertChannels: any }) => {
      pushLog(`🚨 אירוע חדש · נמצאו ${d.nearby.length} מתנדבים · Push${d.alertChannels?.loraDownlink?.sent ? ' + LoRa downlink' : ''}`);
    });
    socket.on('telemetry:chirp', (d: any) => pushLog(`📡 ציוץ LoRa ממכשיר #${d.defibId} · סוללה ${d.battery_pct}%`));
    socket.on('maintenance:lowBattery', (d: any) => pushLog(`🔋 התראת תחזוקה: סוללת ${d.owner} מתחת ל-20% (${d.battery_pct}%)`));
    return () => { socket.close(); };
  }, []);

  function pushLog(msg: string) {
    setLog((prev) => [`${new Date().toLocaleTimeString('he-IL')} — ${msg}`, ...prev].slice(0, 8));
  }

  // מזעיק אירוע במיקום שנבחר על המפה (או במרכז ברירת המחדל).
  async function raiseIncident() {
    const loc = pick ?? { lat: 32.0853, lon: 34.7818 };
    setBusy(true);
    try {
      // מזעיקים דרך authFetch כשיש טוקן: אותו אירוע בדיוק, אבל התשובה תכלול
      // את מספר הטלפון של המתנדב הנבחר. בלי הזדהות השרת מצנזר אותו.
      const res = getToken()
        ? await authFetch<IncidentResult>('/api/incidents', { method: 'POST', body: JSON.stringify(loc) })
        : await api<IncidentResult>('/api/incidents', { method: 'POST', body: JSON.stringify(loc) });
      setResult(res);
    } catch (e) {
      pushLog(`שגיאה: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const chosen = result?.chosen;
  const routeInfo = useMemo(() => result?.route, [result]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">קריאת מצוקה — מפה חיה</h1>
          <span className={`text-xs px-2 py-1 rounded-full ${isAdmin
            ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
            {isAdmin ? 'מוקד מזוהה' : 'לא מזוהה — פרטי קשר מוסתרים'}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-500">
            {pick ? `נבחר מיקום: ${pick.lat.toFixed(4)}, ${pick.lon.toFixed(4)}` : 'לחצו על המפה לבחירת מיקום המצוקה'}
          </span>
          <button onClick={raiseIncident} disabled={busy}
            className="bg-emergency text-white px-5 py-2 rounded-lg font-semibold hover:opacity-90 disabled:opacity-50">
            {busy ? 'מזעיק…' : '🚨 הזעק אירוע'}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* המפה */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm p-2 h-[520px]">
          <DistressMap devices={devices} result={result} onPick={(lat, lon) => setPick({ lat, lon })} />
        </div>

        {/* פאנל מידע */}
        <div className="space-y-4">
          {chosen ? (
            <div className="bg-white rounded-xl shadow-sm p-4">
              <h2 className="font-bold text-lg mb-2">⭐ המתנדב הנבחר</h2>
              <p className="text-sm">שם: <b>{chosen.owner_first_name}</b></p>
              <p className="text-sm">
                טלפון: {chosen.owner_phone ?? (
                  <span className="text-slate-400">מוסתר — התחברו במסך האדמין כדי לראות</span>
                )}
              </p>
              <p className="text-sm">מרחק אווירי: {chosen.distance_m} מ׳</p>
              <p className="text-sm">{chosen.has_lora ? `LoRa · סוללה ${chosen.battery_pct ?? '—'}%` : 'ללא LoRa'}</p>
              {routeInfo && (
                <p className="text-sm mt-2 pt-2 border-t">
                  🚴 מסלול הגעה ({routeInfo.source === 'ors' ? 'שבילי אופניים' : 'קו ישר — הגדר מפתח ORS'}):
                  <b> {(routeInfo.distanceMeters / 1000).toFixed(2)} ק"מ</b> · ≈{Math.round(routeInfo.durationSeconds / 60)} דק׳
                </p>
              )}
              {chosen.estimate.estimated && (
                <p className="text-xs text-amber-700 mt-2">⚠️ מיקום מוערך (dead-reckoning): שידור אחרון {formatAge(chosen.estimate.ageSeconds)}, אי-ודאות ±{chosen.estimate.uncertaintyMeters} מ׳</p>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm p-4 text-slate-500 text-sm">
              עדיין לא הוזעק אירוע. בחרו מיקום ולחצו "הזעק אירוע".
            </div>
          )}

          {/* מקרא */}
          <div className="bg-white rounded-xl shadow-sm p-4 text-sm space-y-1">
            <h3 className="font-bold mb-1">מקרא</h3>
            <p><span className="inline-block w-3 h-3 rounded-full bg-lora align-middle" /> דפיברילטור עם LoRa</p>
            <p><span className="inline-block w-3 h-3 rounded-full bg-slate-400 align-middle" /> דפיברילטור ללא LoRa</p>
            <p><span className="inline-block w-3 h-3 rounded-full bg-green-600 align-middle" /> מתנדב נבחר</p>
            <p><span className="inline-block w-3 h-3 rounded-full bg-amber-500 align-middle" /> מיקום מוערך + הילת אי-ודאות</p>
            <p><span className="inline-block w-3 h-3 rounded-full bg-emergency align-middle" /> מקור המצוקה</p>
          </div>

          {/* יומן זמן-אמת (Socket.IO) */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="font-bold mb-2 text-sm">יומן זמן-אמת</h3>
            <ul className="text-xs text-slate-600 space-y-1">
              {log.length === 0 ? <li className="text-slate-400">אין אירועים עדיין…</li> : log.map((l, i) => <li key={i}>{l}</li>)}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

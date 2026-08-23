'use client';
// אפליקציית המטייל — מי שעלול להזדקק לעזרה. רישום + מסלול רב-יומי + צ'ק-אין + SOS.
import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { api } from '@/lib/api';
import type { Point, Defib } from '@/components/HikerMap';

const TrackPicker = dynamic(() => import('@/components/TrackPicker'), { ssr: false, loading: () => <MapLoading /> });
const HikerMap = dynamic(() => import('@/components/HikerMap'), { ssr: false, loading: () => <MapLoading /> });
const MapLoading = () => <div className="h-full grid place-items-center text-slate-400">טוען מפה…</div>;

const STORAGE_KEY = 'hikerId'; // שומרים את מזהה המטייל בדפדפן כדי לזכור אותו בין רענונים.

interface Hiker {
  id: number; first_name: string; phone: string; lora_id: string | null;
  lat: number | null; lon: number | null; track: Point[] | null; status: string;
  track_start: string | null; track_speed_kmh: number | null;
}

// ערך ברירת מחדל ל-input מסוג datetime-local: "עכשיו" בזמן מקומי (YYYY-MM-DDTHH:mm).
function nowLocalInput(): string {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); // מתקנן ל-toISOString שיחזיר זמן מקומי
  return d.toISOString().slice(0, 16);
}
// תצוגה נוחה של שעת יציאה שמורה.
function fmtTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
}

export default function HikerPage() {
  const [hikerId, setHikerId] = useState<number | null>(null);
  const [hiker, setHiker] = useState<Hiker | null>(null);
  const [checking, setChecking] = useState(true);

  // בעליית הדף — בודקים אם כבר נרשמנו (localStorage).
  useEffect(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (saved) { setHikerId(Number(saved)); }
    else setChecking(false);
  }, []);

  // טוענים את נתוני המטייל כשיש מזהה.
  const [loadErr, setLoadErr] = useState('');
  const [retry, setRetry] = useState(0); // מפתח ניסיון חוזר — שינוי שלו מריץ את הטעינה מחדש
  useEffect(() => {
    if (hikerId == null) return;
    setChecking(true);
    api<Hiker>(`/api/hikers/${hikerId}`)
      .then((h) => { setHiker(h); setLoadErr(''); })
      .catch((err: Error) => {
        // רק "מטייל לא נמצא" מצדיק ניתוק. שרת שלא זמין לא אמור למחוק את ההרשמה
        // מהדפדפן — אחרת רענון בזמן תקלה מוחק את הזהות של המשתמש.
        if (err.message.includes('לא נמצא')) {
          window.localStorage.removeItem(STORAGE_KEY);
          setHikerId(null);
        } else {
          setLoadErr(err.message);
        }
      })
      .finally(() => setChecking(false));
  }, [hikerId, retry]);

  function onRegistered(id: number) {
    window.localStorage.setItem(STORAGE_KEY, String(id));
    setHikerId(id);
    setChecking(true);
  }
  function reset() { window.localStorage.removeItem(STORAGE_KEY); setHikerId(null); setHiker(null); }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="text-center">
        <h1 className="text-2xl font-bold">🥾 אפליקציית מטייל</h1>
        <p className="text-slate-500 text-sm">למי שיוצא לטבע — הגדירו מסלול, שתפו מיקום, ובחירום לחצו SOS</p>
      </div>

      {/* מסגרת טלפון */}
      <div className="w-[380px] max-w-full bg-slate-900 rounded-[2.5rem] p-3 shadow-xl">
        <div className="bg-white rounded-[2rem] overflow-hidden min-h-[680px] relative flex flex-col">
          <div className="h-6 bg-slate-900 flex justify-center"><div className="w-28 h-4 bg-slate-900 rounded-b-2xl" /></div>
          <div className="bg-lora text-white px-4 py-3 font-bold">איפה דפי · מטייל</div>
          {/* overflow-y-auto: תוכן ארוך (טופס + מפה) נגלל בתוך המסגרת במקום להיחתך */}
          <div className="flex-1 overflow-y-auto">
            {checking ? <div className="p-6 text-slate-400">טוען…</div>
              : hiker ? <Dashboard hiker={hiker} onReset={reset} onRefresh={() => api<Hiker>(`/api/hikers/${hiker.id}`).then(setHiker).catch(() => {})} />
              : loadErr ? (
                <div className="p-6 space-y-3 text-center">
                  <p className="text-sm text-red-700">{loadErr}</p>
                  <button onClick={() => setRetry((n) => n + 1)} className="text-sm bg-lora text-white px-4 py-2 rounded-lg font-bold">
                    נסו שוב
                  </button>
                  <button onClick={reset} className="block mx-auto text-xs text-slate-400 underline">הרשמה מחדש</button>
                </div>
              )
              : <RegisterForm onRegistered={onRegistered} />}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- רישום + הגדרת מסלול ----------
function RegisterForm({ onRegistered }: { onRegistered: (id: number) => void }) {
  const [form, setForm] = useState({ firstName: '', phone: '', loraId: '' });
  const [track, setTrack] = useState<Point[]>([]);
  const [speed, setSpeed] = useState(5);
  const [startTime, setStartTime] = useState(nowLocalInput()); // שעת יציאה מתוכננת
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      const hasTrack = track.length >= 2;
      const res = await api<{ hikerId: number }>('/api/hikers/register', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          track: hasTrack ? track : undefined,
          trackSpeedKmh: hasTrack ? speed : undefined,
          trackStart: hasTrack ? new Date(startTime).toISOString() : undefined,
        }),
      });
      onRegistered(res.hikerId);
    } catch (e) { setErr((e as Error).message); }
  }

  return (
    <form onSubmit={submit} className="p-4 space-y-4">
      <div>
        <h2 className="font-display text-xl leading-snug">לפני שיוצאים לדרך</h2>
        <p className="text-xs text-slate-500 mt-1 leading-relaxed">שני פרטים ומסלול על המפה — כדי שנדע איפה לחפש אתכם אם יידרש.</p>
      </div>

      <Labeled label="שם פרטי" required>
        <input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={inp} />
      </Labeled>
      <Labeled label="מספר נייד" required hint="אליו נחזור אם תישלח מכם קריאת SOS.">
        <input required type="tel" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
          className={`${inp} text-right`} placeholder="050-0000000" />
      </Labeled>
      <Labeled label="מזהה LoRa" hint="אופציונלי. יש לכם מכשיר? כך נאתר אתכם גם באזורים בלי קליטה.">
        <input dir="ltr" value={form.loraId} onChange={(e) => setForm({ ...form, loraId: e.target.value })}
          className={`${inp} text-right`} placeholder="DEV-1234" />
      </Labeled>

      <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-slate-800">מסלול הטיול המתוכנן</span>
          {track.length > 0 && <button type="button" onClick={() => setTrack([])} className="text-xs text-emergency hover:underline">נקה</button>}
        </div>
        <p className="text-xs text-slate-500 leading-relaxed">סמנו על המפה את המסלול (אפשר רב-יומי). זה מה שמאפשר לאתר אתכם גם כשאין GPS.</p>
        <div className="h-48 rounded-lg overflow-hidden">
          <TrackPicker points={track} onAdd={(p) => setTrack((prev) => [...prev, p])} />
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className={track.length ? 'text-slate-700 font-medium' : 'text-slate-400'}>
            {track.length === 0 ? 'טרם סומן מסלול — לחצו על המפה' : `${track.length} נקודות סומנו`}
          </span>
          {track.length >= 2 && (
            <label className="flex items-center gap-1">מהירות (קמ"ש):
              <input type="number" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-14 border rounded px-1 py-0.5" />
            </label>
          )}
        </div>
        {track.length >= 2 && (
          <label className="block text-xs text-slate-600">
            שעת יציאה לטיול:
            <input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" />
            <span className="text-slate-400">ממנה נחשב מיקומך המשוער אם תזדקק לעזרה</span>
          </label>
        )}
      </div>

      <button type="submit" className="w-full bg-lora text-white py-2.5 rounded-lg font-bold">הירשם והתחל טיול</button>
      {err && <p className="text-red-600 text-sm">{err}</p>}
    </form>
  );
}

// ---------- לוח המטייל: מיקום, צ'ק-אין, SOS ----------
function Dashboard({ hiker, onReset, onRefresh }: { hiker: Hiker; onReset: () => void; onRefresh: () => void }) {
  const [mode, setMode] = useState<'idle' | 'checkin' | 'route'>('idle'); // checkin=עדכון מיקום, route=עריכת מסלול
  const [sosPoint, setSosPoint] = useState<Point | null>(null); // נקודת מצוקה שנוֹעצה על המפה (בכל רגע, לא רק ב-SOS)
  const [sos, setSos] = useState<any | null>(null);
  const [msg, setMsg] = useState('');
  const [devices, setDevices] = useState<Defib[]>([]);   // דפיברילטורים להצגה על המפה
  const [newTrack, setNewTrack] = useState<Point[]>([]); // מסלול חדש בעת עריכה
  const [speed, setSpeed] = useState(5);
  const [startTime, setStartTime] = useState(nowLocalInput()); // שעת יציאה בעת עריכת מסלול
  const current = hiker.lat != null && hiker.lon != null ? { lat: hiker.lat, lon: hiker.lon } : null;
  const estimate = sos?.estimate ? { lat: sos.estimate.lat, lon: sos.estimate.lon } : null;

  // טוענים דפיברילטורים כדי שהמטייל יראה איפה יש עזרה בסביבה.
  useEffect(() => { api<Defib[]>('/api/devices').then(setDevices).catch(() => {}); }, []);

  // הודעה חולפת. שגיאה נשארת ארוך יותר — יש בה טקסט שצריך להספיק לקרוא.
  function flash(m: string) {
    setMsg(m);
    const isError = !m.includes('✓') && !m.includes('🥾');
    setTimeout(() => setMsg(''), isError ? 6000 : 2200);
  }
  async function doCheckin(lat: number, lon: number) {
    try {
      await api(`/api/hikers/${hiker.id}/checkin`, { method: 'POST', body: JSON.stringify({ lat, lon }) });
      setMode('idle'); flash('צ׳ק-אין נשמר ✓'); onRefresh();
    } catch (err) {
      flash((err as Error).message); // בלי זה, כשל בשמירה נראה כאילו כלום לא נלחץ
    }
  }
  // שולח SOS. אם point סופק — מיקום מדויק שנועץ על המפה; אחרת — מיקום משוער (dead-reckoning).
  async function doSos(point?: Point | null) {
    try {
      const body = point ? { lat: point.lat, lon: point.lon } : {};
      const res = await api(`/api/hikers/${hiker.id}/sos`, { method: 'POST', body: JSON.stringify(body) });
      setSos(res); setMode('idle'); setSosPoint(null); onRefresh();
    } catch (err) {
      flash((err as Error).message); // למשל: אין מספיק מידע למיקום כשלא סומן פין ואין מסלול/צ׳ק-אין
    }
  }
  async function saveRoute() {
    if (newTrack.length < 2) { flash('סמנו לפחות 2 נקודות'); return; }
    try {
      await api(`/api/hikers/${hiker.id}/track`, {
        method: 'PATCH',
        body: JSON.stringify({ track: newTrack, trackSpeedKmh: speed, trackStart: new Date(startTime).toISOString() }),
      });
      setMode('idle'); setNewTrack([]); flash('המסלול נשמר ✓'); onRefresh();
    } catch (err) {
      flash((err as Error).message); // המסלול נשאר על המסך כדי שלא יאבד
    }
  }
  // "יציאה עכשיו" — מאפס את שעת היציאה לרגע זה (למי שהגדיר מסלול מראש ויצא רק עכשיו).
  async function startNow() {
    try {
      await api(`/api/hikers/${hiker.id}/start`, { method: 'POST' });
      flash('יציאה נרשמה — בהצלחה בטיול! 🥾'); onRefresh();
    } catch (err) {
      flash((err as Error).message);
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-2 flex items-center justify-between border-b">
        <div>
          <div className="font-bold">שלום, {hiker.first_name}</div>
          <div className="text-xs">
            סטטוס: {hiker.status === 'sos' ? <span className="text-red-600 font-bold">SOS פעיל</span> : <span className="text-green-600">בטיול</span>}
            {hiker.track ? <><br />מסלול {hiker.track.length} נק׳ · יציאה: {fmtTime(hiker.track_start)}</> : <> · ללא מסלול</>}
          </div>
        </div>
        <button onClick={onReset} className="text-xs text-slate-400">התנתק</button>
      </div>

      {msg && (
        <div className={`text-sm text-center py-1 ${msg.includes('✓') || msg.includes('🥾')
          ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg}</div>
      )}
      {mode === 'checkin' && <div className="bg-lora/10 text-lora text-xs text-center py-1.5">לחצו על המפה כדי לעדכן את מיקומכם הנוכחי</div>}
      {mode === 'route' && <div className="bg-lora/10 text-lora text-xs text-center py-1.5">לחצו על המפה לסימון מסלול הטיול, ואז "שמור מסלול"</div>}
      {mode === 'idle' && !sosPoint && !sos && <div className="bg-red-50 text-red-700 text-xs text-center py-1.5">💡 הקישו על המפה לסימון מקום, ואז "הזעק עזרה כאן"</div>}

      {/* גובה קבוע (ולא flex/min-h) — Leaflet חייב מיכל בגובה מוגדר בעת האתחול אחרת האריחים לא נטענים. */}
      <div className="h-[300px]">
        {mode === 'route'
          ? <TrackPicker points={newTrack} onAdd={(p) => setNewTrack((prev) => [...prev, p])} />
          : <HikerMap
              track={hiker.track ?? []} current={current} devices={devices}
              estimate={sosPoint ?? estimate}
              onTap={mode === 'checkin' ? doCheckin : mode === 'idle' ? (la, lo) => setSosPoint({ lat: la, lon: lo }) : undefined} />}
      </div>

      {/* תוצאת SOS */}
      {sos && mode === 'idle' && (
        <div className="bg-red-50 text-red-800 text-xs p-3 space-y-0.5">
          <p className="font-bold">🆘 נשלחה קריאת מצוקה!</p>
          <p>
            מיקומך {sos.estimate.manual ? 'לפי הנקודה שסימנת על המפה' : sos.estimate.estimated ? 'הוערך מהמסלול' : 'לפי הצ׳ק-אין האחרון'}
            {!sos.estimate.manual && sos.estimate.uncertaintyMeters > 0 && ` (±${sos.estimate.uncertaintyMeters} מ׳)`}.
          </p>
          <p>{sos.incident.chosen ? `מתנדב בדרך אליך: ${sos.incident.chosen.owner_first_name} (${sos.incident.nearby.length} מתנדבים אותרו)` : 'לא נמצא מתנדב ברדיוס — המוקד עודכן'}</p>
        </div>
      )}

      {mode === 'route' ? (
        <div className="p-3 space-y-2">
          <div className="flex items-center gap-2 text-xs">
            <label className="flex items-center gap-1">מהירות (קמ"ש):
              <input type="number" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="w-14 border rounded px-1 py-0.5" />
            </label>
            <span className="text-slate-500">{newTrack.length} נק׳</span>
          </div>
          <label className="block text-xs text-slate-600">שעת יציאה:
            <input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full border rounded px-2 py-1 mt-0.5" />
          </label>
          <div className="flex gap-2">
            <button onClick={() => { setMode('idle'); setNewTrack([]); }} className="mr-auto py-2 px-3 rounded-lg bg-slate-200 text-sm">ביטול</button>
            <button onClick={saveRoute} className="py-2 px-3 rounded-lg bg-lora text-white text-sm font-bold">שמור מסלול</button>
          </div>
        </div>
      ) : (
        <div className="p-3 space-y-2">
          {/* כרטיס הזעקה מהמקום שנועץ על המפה — מופיע ברגע שמקישים על המפה */}
          {mode === 'idle' && sosPoint && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-2 space-y-2">
              <div className="text-xs text-red-700 font-semibold text-center">📍 סומן מקום על המפה</div>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button onClick={() => doSos(sosPoint)} className="py-3 rounded-xl bg-emergency text-white font-extrabold">🆘 הזעק עזרה כאן</button>
                <button onClick={() => setSosPoint(null)} className="py-3 px-3 rounded-xl bg-slate-200 text-sm font-bold">נקה</button>
              </div>
            </div>
          )}
          {/* "יציאה עכשיו" — למי שהגדיר מסלול מראש ויוצא רק עכשיו */}
          {hiker.track && hiker.status !== 'sos' && (
            <button onClick={startNow} className="w-full py-2 rounded-lg bg-green-600 text-white text-sm font-bold">🚩 יציאה לטיול עכשיו (איפוס שעת יציאה)</button>
          )}
          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => { setSosPoint(null); setMode(mode === 'checkin' ? 'idle' : 'checkin'); }}
              className={`py-3 rounded-xl text-sm font-bold ${mode === 'checkin' ? 'bg-slate-300' : 'bg-lora text-white'}`}>
              {mode === 'checkin' ? 'ביטול' : '📍 צ׳ק-אין'}
            </button>
            <button onClick={() => { setSosPoint(null); setNewTrack([]); setStartTime(nowLocalInput()); setMode('route'); }} className="py-3 rounded-xl text-sm font-bold bg-slate-800 text-white">🗺️ מסלול</button>
            <button onClick={() => doSos(null)} className="py-3 rounded-xl font-extrabold bg-emergency text-white">🆘 SOS</button>
          </div>
          <p className="text-[11px] text-slate-400 text-center leading-tight">הקישו על המפה לסימון מקום מדויק ואז "הזעק עזרה כאן", או "🆘 SOS" לשליחה עם מיקום משוער.</p>
        </div>
      )}
    </div>
  );
}


// תווית שדה קומפקטית — עדיפה על placeholder בלבד, שנעלם ברגע שמתחילים להקליד.
function Labeled({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold text-slate-700 mb-1">
        {label}{required && <span className="text-emergency"> *</span>}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-slate-400 mt-1 leading-relaxed">{hint}</span>}
    </label>
  );
}

const inp = 'w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-lora';

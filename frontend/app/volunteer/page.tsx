'use client';
// סימולטור אפליקציית המתנדב — הצד של הטלפון: קבלת התראה → "אני בדרך" → ניווט → מצב גיבוי LoRa.
import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { io, Socket } from 'socket.io-client';
import { api, API_BASE } from '@/lib/api';
import type { Device, Nearby, IncidentResult } from '@/components/DistressMap';

const NavMap = dynamic(() => import('@/components/NavMap'), { ssr: false, loading: () => <div className="h-full grid place-items-center text-slate-400">טוען מפה…</div> });
// מפת סימון המיקום בהרשמה — אותו רכיב שאפליקציית המטייל משתמשת בו.
const TrackPicker = dynamic(() => import('@/components/TrackPicker'), {
  ssr: false,
  loading: () => <div className="h-full grid place-items-center text-slate-400 text-xs">טוען מפה…</div>,
});

// מצבי האפליקציה: ממתין → התראה נכנסת → בניווט → הגעה.
type Phase = 'idle' | 'alert' | 'navigating' | 'arrived';

// המטען שמגיע ב-Socket.IO עם אירוע חדש (כולל alertChannels).
interface IncidentPayload extends IncidentResult { incidentId: string; alertChannels: any; }

export default function VolunteerPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [me, setMe] = useState<string>('auto'); // 'auto' = לשחק את המתנדב הנבחר
  const [armed, setArmed] = useState(false);     // האם האפליקציה "מופעלת" (אישור להשמעת צליל)
  const [phase, setPhase] = useState<Phase>('idle');
  const [incident, setIncident] = useState<IncidentPayload | null>(null);
  const [responder, setResponder] = useState<Nearby | null>(null); // המתנדב שאני מייצג באירוע הזה
  const [offline, setOffline] = useState(false); // מצב גיבוי LoRa (אין קליטה)
  const audioCtx = useRef<AudioContext | null>(null);
  const [devicesErr, setDevicesErr] = useState('');
  const [simErr, setSimErr] = useState(''); // הודעת כשל של "הדמיית קריאה נכנסת"
  const [ackErr, setAckErr] = useState(''); // כשל בעדכון המוקד על "אני בדרך"
  // התראת תחזוקה על המכשיר שלי. עד כה היא שודרה אבל רק מסך המוקד האזין לה —
  // בעל המכשיר, שהוא היחיד שיכול להטעין אותו, לא ידע עליה כלום.
  const [maintenance, setMaintenance] = useState<{ defibId: number; battery_pct: number; owner: string } | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const lastHandledId = useRef<string | null>(null); // מונע טיפול כפול באותו אירוע (socket + תגובת POST)
  // ה-handler של ה-socket צריך את הערכים העדכניים של me ו-armed, אבל אסור שהחיבור
  // ייבנה מחדש בכל שינוי שלהם — אירוע שנשדר באמצע הבנייה היה נעלם, והמתנדב לא היה יודע
  // שהייתה קריאה. לכן הערכים נקראים מ-ref וה-effect רץ פעם אחת בלבד.
  const meRef = useRef(me);
  const armedRef = useRef(armed);
  useEffect(() => { meRef.current = me; }, [me]);
  useEffect(() => { armedRef.current = armed; }, [armed]);

  // טוען את רשימת המכשירים לבורר הזהות.
  // חשוב: לא בולעים את השגיאה. אם השרת עלה מחדש בדיוק ברגע הזה, בליעה שקטה
  // הייתה משאירה את הבורר ריק לנצח בלי שהמשתמש יבין למה. לכן: הודעה + ניסיון חוזר.
  const loadDevices = useCallback(async () => {
    try {
      setDevices(await api<Device[]>('/api/devices'));
      setDevicesErr('');
    } catch {
      setDevicesErr('לא הצלחנו לטעון את רשימת המתנדבים');
    }
  }, []);

  useEffect(() => { loadDevices(); }, [loadDevices]);

  // מתחבר ל-Socket.IO פעם אחת ומאזין לאירועים חדשים.
  useEffect(() => {
    const socket = io(API_BASE, { withCredentials: true });
    socketRef.current = socket;
    socket.on('incident:new', (p: IncidentPayload) => handleIncoming(p));
    socket.on('maintenance:lowBattery', (m: { defibId: number; battery_pct: number; owner: string }) => handleMaintenance(m));
    return () => { socket.close(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // מחליט אם האירוע רלוונטי אליי, ומי המתנדב שאני מייצג.
  function handleIncoming(p: IncidentPayload) {
    if (!armedRef.current) return; // אפליקציה כבויה — לא מקבלים התראות
    if (lastHandledId.current === p.incidentId) return; // כבר טופל (הגיע גם ב-socket וגם בתגובת ה-POST)
    lastHandledId.current = p.incidentId;
    const meNow = meRef.current;
    let mine: Nearby | null = null;
    if (meNow === 'auto') mine = p.chosen;                       // מצב אוטומטי: אני הנבחר
    else mine = p.nearby.find((n) => String(n.id) === meNow) ?? null; // מכשיר ספציפי ברדיוס
    if (!mine) return; // האירוע לא ברדיוס שלי — מתעלמים

    setIncident(p);
    setResponder(mine);
    setPhase('alert');
    beep();
    navigator.vibrate?.([300, 150, 300, 150, 300]); // רטט (אם נתמך) — "מתגבר על נא להפריע"
  }

  // האם התראת התחזוקה נוגעת למכשיר שלי?
  // כשנבחר מכשיר ספציפי — רק הוא. במצב "אוטומטי" אין לי מכשיר קבוע, ולכן מוצגת
  // כל התראה (עם מזהה המכשיר), אחרת במצב הזה לא הייתה מגיעה אף התראה.
  // בכוונה לא תלוי ב-armed: זו הודעת תחזוקה על תקינות המכשיר, לא קריאה שדורשת כוננות.
  function handleMaintenance(m: { defibId: number; battery_pct: number; owner: string }) {
    const meNow = meRef.current;
    if (meNow !== 'auto' && String(m.defibId) !== meNow) return;
    setMaintenance(m);
  }

  // צליל התראה קצר ב-Web Audio (מותר לנגן כי המשתמש כבר לחץ "הפעל אפליקציה").
  function beep() {
    try {
      const ctx = audioCtx.current ?? new AudioContext();
      audioCtx.current = ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880; osc.type = 'square';
      gain.gain.value = 0.08;
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    } catch { /* דפדפן חוסם אודיו — נסתפק בוויזואל */ }
  }

  // כפתור הדגמה: מזעיק אירוע דרך ה-API ומטפל בתגובה ישירות.
  // כדי שההדגמה תעבוד תמיד (בלי תלות ברדיוס שהאדמין הגדיר) — ממקמים את האירוע ליד מכשיר אמיתי.
  async function simulateIncoming() {
    let loc = { lat: 32.0853, lon: 34.7818 }; // ברירת מחדל: מרכז ת"א
    if (devices.length) {
      const d = devices[Math.floor(Math.random() * devices.length)];
      // ג'יטר קטן (~500 מ') כדי שהאירוע יהיה "ליד" מכשיר ולא בדיוק עליו.
      loc = { lat: d.lat + (Math.random() - 0.5) * 0.005, lon: d.lon + (Math.random() - 0.5) * 0.005 };
    }
    // בלי ה-try הזה, כשל בהזעקה (למשל Mongo לא זמין) היה שקט לחלוטין:
    // הכפתור נלחץ, שום דבר לא קרה, ואין שום הסבר על המסך.
    try {
      const res = await api<IncidentPayload>('/api/incidents', { method: 'POST', body: JSON.stringify(loc) });
      // אם לא נבחר מתנדב ברדיוס — handleIncoming יתעלם בשקט, לכן מיידעים את המשתמש כאן.
      if (!res.chosen) setSimErr('לא נמצא מתנדב ברדיוס — הגדילו את הרדיוס במסך האדמין');
      else setSimErr('');
      handleIncoming(res);
    } catch (err) {
      setSimErr((err as Error).message);
    }
  }

  // "אני בדרך" — מאשר הגעה לשרת ועובר לניווט.
  async function accept() {
    // אם עדכון המוקד נכשל, המתנדב עדיין יוצא לדרך — אבל צריך לדעת שהמוקד לא עודכן.
    if (incident) {
      try {
        await api(`/api/incidents/${incident.incidentId}/ack`, { method: 'POST' });
        setAckErr('');
      } catch (err) {
        setAckErr(`המוקד לא עודכן (${(err as Error).message}) — צאו לדרך בכל מקרה`);
      }
    }
    setPhase('navigating');
  }

  function decline() { reset(); }
  function reset() { setPhase('idle'); setIncident(null); setResponder(null); setOffline(false); }

  // מסלול ותצוגה לניווט: אם אני הנבחר — המסלול המחושב; אחרת קו ישר מהמיקום שלי ליעד.
  const from = responder ? { lat: responder.estimate.lat, lon: responder.estimate.lon } : null;
  const to = incident ? incident.location : null;
  const isChosen = responder && incident?.chosen?.id === responder.id;
  const route: [number, number][] =
    isChosen && incident?.route ? incident.route.coordinates : from && to ? [[from.lat, from.lon], [to.lat, to.lon]] : [];
  const routeKm = incident?.route && isChosen ? (incident.route.distanceMeters / 1000).toFixed(2) : from && to ? '—' : '—';
  const etaMin = incident?.route && isChosen ? Math.round(incident.route.durationSeconds / 60) : null;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="text-center">
        <h1 className="text-2xl font-bold">📱 סימולטור אפליקציית מתנדב</h1>
        <p className="text-slate-500 text-sm">כך נראית החוויה בטלפון של המתנדב שמקבל את הקריאה</p>
      </div>

      {/* מסגרת טלפון */}
      <div className="w-[380px] max-w-full bg-slate-900 rounded-[2.5rem] p-3 shadow-xl">
        <div className="bg-white rounded-[2rem] overflow-hidden h-[680px] relative flex flex-col">
          {/* נאץ' */}
          <div className="h-6 bg-slate-900 flex justify-center"><div className="w-28 h-4 bg-slate-900 rounded-b-2xl" /></div>

          {/* פס עליון של האפליקציה */}
          <div className="bg-emergency text-white px-4 py-3 flex items-center justify-between">
            <span className="font-bold">איפה דפי · מתנדב</span>
            <span className={`text-xs px-2 py-0.5 rounded-full ${armed ? 'bg-white/20' : 'bg-black/30'}`}>{armed ? 'פעיל' : 'כבוי'}</span>
          </div>

          {/* התראת תחזוקה — מעל כל המסכים, אבל בלי לחסום קריאת מצוקה פעילה */}
          {maintenance && (
            <div className="bg-amber-100 border-b border-amber-300 px-3 py-2 flex items-start gap-2 shrink-0">
              <span className="text-lg leading-none mt-0.5">🔋</span>
              <div className="flex-1 min-w-0">
                <div className="text-[12.5px] font-bold text-amber-900">התראת תחזוקה — סוללה חלשה</div>
                <div className="text-[11.5px] text-amber-800 leading-snug">
                  המכשיר שלך (#{maintenance.defibId}) על {maintenance.battery_pct}% — יש להטעין אותו כדי להישאר ברשת.
                </div>
              </div>
              <button onClick={() => setMaintenance(null)}
                className="text-amber-700 text-xs font-bold px-1.5 py-0.5 hover:bg-amber-200 rounded shrink-0"
                aria-label="סגירת ההתראה">✕</button>
            </div>
          )}

          {/* תוכן משתנה לפי המצב */}
          {/* overflow-y-auto: המסגרת בגובה קבוע, ותוכן ארוך (כמו טופס ההרשמה) חייב להיגלל ולא להיחתך */}
          <div className="flex-1 relative overflow-y-auto">
            {phase === 'idle' && <IdleScreen {...{ armed, setArmed, me, setMe, devices, simulateIncoming, audioCtx, onRegistered: loadDevices, devicesErr, reloadDevices: loadDevices, simErr }} />}
            {phase === 'alert' && incident && responder && (
              <AlertScreen {...{ responder, isChosen: !!isChosen, routeKm, etaMin, accept, decline }} />
            )}
            {phase === 'navigating' && from && to && (
              <NavScreen {...{ from, to, route, offline, setOffline, routeKm, etaMin, isChosen: !!isChosen, routeSource: incident?.route?.source ?? null, ackErr, onArrived: () => setPhase('arrived') }} />
            )}
            {phase === 'arrived' && <ArrivedScreen onReset={reset} />}
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-400 max-w-md text-center">
        טיפ להדגמה: אפשר לפתוח את דף "קריאת מצוקה" בטאב אחר ולהזעיק אירוע — ההתראה תקפוץ כאן. או פשוט ללחוץ "הדמיית קריאה נכנסת".
      </p>
    </div>
  );
}

// ---------- מסך המתנה ----------
function IdleScreen({ armed, setArmed, me, setMe, devices, simulateIncoming, audioCtx, onRegistered, devicesErr, reloadDevices, simErr }: any) {
  const [showReg, setShowReg] = useState(false);
  const [reg, setReg] = useState({ firstName: '', phone: '', loraId: '' });
  const [regRadius, setRegRadius] = useState(3000); // רדיוס אישי בהרשמה מהאפליקציה
  const [regMsg, setRegMsg] = useState('');
  // מיקום המתנדב. זו אפליקציית טלפון — ה-GPS של הדפדפן הוא בדיוק המקור הנכון.
  const [regGeo, setRegGeo] = useState<{ lat: number; lon: number } | null>(null);
  const [regGeoState, setRegGeoState] = useState<'idle' | 'loading' | 'ok' | 'denied'>('idle');
  // המיקום מסומן על המפה. לחיצה על המפה מחליפה את הנקודה — כמו באפליקציית המטייל.
  const [point, setPoint] = useState<{ lat: number; lon: number } | null>(null);
  // מרכוז המפה קורה *רק* כשהמיקום הגיע מה-GPS. אם ממרכזים גם על לחיצה, המפה זזה
  // ומתקרבת מתחת לאצבע בדיוק כשמנסים לכוון נקודה במדויק.
  const [mapCenter, setMapCenter] = useState<{ lat: number; lon: number } | undefined>(undefined);

  // מבקשים מיקום כשנפתח טופס ההרשמה (ולא בעליית הדף — כדי לא להקפיץ הרשאה סתם).
  // המתנדב לוחץ "שלח מיקום" → ה-GPS ממלא את השדות, והוא יכול לתקן אותם ידנית.
  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) { setRegGeoState('denied'); return; }
    setRegGeoState('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setRegGeo(p);
        setPoint(p);
        setMapCenter(p);   // רק כאן ממרכזים — זה המקרה שבו המשתמש ביקש "קח אותי למיקום שלי"
        setRegGeoState('ok');
      },
      () => setRegGeoState('denied'),
      { timeout: 10_000 }
    );
  }, []);


  // הרשמה כמתנדב חדש (בעל דפיברילטור + LoRa) ישירות מהאפליקציה.
  async function register(e: React.FormEvent) {
    e.preventDefault();
    setRegMsg('');
    try {
      // בלי מיקום השרת נופל לברירת מחדל (מרכז תל אביב) וה-geo-fencing היה שגוי.
      if (!point) { setRegMsg('סמנו את מיקומכם על המפה, או לחצו "שלח מיקום"'); return; }
      await api('/api/register', {
        method: 'POST',
        body: JSON.stringify({
          ...reg,
          category: 'defib_with_lora',
          lat: point.lat,
          lon: point.lon,
          alertRadiusM: regRadius > 0 ? regRadius : undefined,
        }),
      });
      setRegMsg('נרשמת! מעדכן רשימה…');
      setReg({ firstName: '', phone: '', loraId: '' });
      setRegRadius(3000);
      setRegGeo(null);
      setRegGeoState('idle');
      setPoint(null);
      setMapCenter(undefined);
      setShowReg(false);
      onRegistered?.(); // רענון רשימת המכשירים
    } catch (err) { setRegMsg((err as Error).message); }
  }

  // המכשיר שנבחר בבורר "אני:" (אם נבחר מכשיר ספציפי ולא "אוטומטי").
  const selectedDevice: Device | undefined = me !== 'auto' ? devices.find((d: Device) => String(d.id) === me) : undefined;

  return (
    <div className="p-5 h-full flex flex-col gap-4">
      <div className="text-center mt-4">
        <div className="text-5xl mb-2">🚴</div>
        <h2 className="font-bold text-lg">{armed ? 'ממתין לקריאות…' : 'האפליקציה כבויה'}</h2>
        <p className="text-sm text-slate-500">{armed ? 'תקבל התראה רועשת כשתהיה קריאת מצוקה בקרבתך.' : 'הפעל את האפליקציה כדי לקבל התראות.'}</p>
      </div>

      <label className="text-sm">
        <span className="block text-slate-600 mb-1">אני:</span>
        <select value={me} onChange={(e) => setMe(e.target.value)} className="w-full border rounded-lg px-3 py-2">
          <option value="auto">המתנדב הנבחר (אוטומטי)</option>
          {devices.map((d: Device) => <option key={d.id} value={String(d.id)}>#{d.id} · {d.owner_first_name}{d.has_lora ? ' · LoRa' : ''}</option>)}
        </select>
        {devicesErr && (
          <span className="mt-1 flex items-center gap-2 text-xs text-emergency">
            {devicesErr}
            <button type="button" onClick={reloadDevices} className="underline font-semibold">נסה שוב</button>
          </span>
        )}
      </label>

      {/* הרשמה כמתנדב חדש */}
      <div className="border rounded-lg p-2 bg-slate-50">
        <button type="button" onClick={() => setShowReg((v) => !v)} className="text-sm text-lora font-medium">
          {showReg ? '− סגור' : '➕ הרשמה כמתנדב חדש'}
        </button>
        {showReg && (
          <form onSubmit={register} className="mt-3 space-y-3">
            <RegField label="שם פרטי" required>
              <input required value={reg.firstName} onChange={(e) => setReg({ ...reg, firstName: e.target.value })} className={regInput} />
            </RegField>
            <RegField label="מספר נייד" required>
              <input required type="tel" dir="ltr" value={reg.phone} onChange={(e) => setReg({ ...reg, phone: e.target.value })}
                className={`${regInput} text-right`} placeholder="050-0000000" />
            </RegField>
            <RegField label="מזהה LoRa" required hint="מודפס על גב המכשיר.">
              <input required dir="ltr" value={reg.loraId} onChange={(e) => setReg({ ...reg, loraId: e.target.value })}
                className={`${regInput} text-right`} placeholder="DEV-1234" />
            </RegField>
            <RegField label="מאיזה מרחק לקרוא לך" hint="במטרים. 3000 = כ-3 ק״מ סביבך.">
              <input type="number" min={100} step={100} value={regRadius} onChange={(e) => setRegRadius(Number(e.target.value))} className={regInput} />
            </RegField>
            {/* המיקום — מפה, בדיוק כמו באפליקציית המטייל. לחיצה מסמנת אותך. */}
            <div className="rounded-lg bg-slate-50 border border-slate-200 overflow-hidden">
              <div className="px-3 pt-2.5 pb-2 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-700">איפה אתה?</span>
                <button type="button" onClick={locate}
                  className="text-[11px] font-bold text-lora border border-lora rounded-md px-2 py-1 hover:bg-sky-50">
                  {regGeoState === 'loading' ? '📍 מאתר…' : '📍 שלח מיקום'}
                </button>
              </div>
              <p className="px-3 pb-2 text-[10.5px] text-slate-500 leading-relaxed">
                {regGeoState === 'denied'
                  ? 'האיתור נדחה — לחץ על המפה כדי לסמן את מיקומך.'
                  : 'לחץ על המפה כדי לסמן, או "שלח מיקום" כדי לאתר אוטומטית.'}
              </p>
              <div className="h-40">
                <TrackPicker points={point ? [point] : []} onAdd={(p: { lat: number; lon: number }) => setPoint(p)} center={mapCenter} zoom={14} />
              </div>
              <p className="px-3 py-2 text-[10.5px]">
                {point
                  ? <span className="text-emerald-700 font-bold">✓ המיקום סומן <span dir="ltr" className="font-normal">({point.lat.toFixed(4)}, {point.lon.toFixed(4)})</span></span>
                  : <span className="text-amber-800">טרם סומן מיקום</span>}
              </p>
              {/* מסביר את המתח בין המסך למפרט: אם LoRa משדר מיקום, למה לסמן? */}
              <p className="px-3 pb-2.5 text-[10px] text-slate-400 leading-relaxed">
                זו נקודת הפתיחה. מכשיר ה-LoRa יעדכן את המיקום לבד בכל ציוץ.
              </p>
            </div>
            <button type="submit" disabled={!point}
              className="w-full bg-lora text-white py-2 rounded-lg text-sm font-bold hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed">
              צרפו אותי לרשת
            </button>
          </form>
        )}
        {regMsg && <p className="text-xs text-slate-600 mt-1">{regMsg}</p>}
      </div>

      {/* עריכת הרדיוס האישי של המכשיר הנבחר */}
      {selectedDevice && (
        <RadiusEditor key={selectedDevice.id} device={selectedDevice} onSaved={onRegistered} />
      )}

      {!armed ? (
        <button
          onClick={() => { try { audioCtx.current = new AudioContext(); } catch {} setArmed(true); }}
          className="mt-auto bg-emergency text-white py-3 rounded-xl font-bold">
          הפעל אפליקציה
        </button>
      ) : (
        <div className="mt-auto">
          {simErr && <p className="text-xs text-emergency mb-2 text-center">{simErr}</p>}
          <button onClick={simulateIncoming} className="w-full bg-slate-800 text-white py-3 rounded-xl font-bold">
            🔔 הדמיית קריאה נכנסת
          </button>
        </div>
      )}
    </div>
  );
}

// ---------- עורך רדיוס אישי למכשיר קיים ----------
// המתנדב (המזוהה לפי מזהה המכשיר) קובע מאיזה מרחק לקבל קריאות. ריק = ללא הגבלה אישית (רק הרדיוס הכללי).
function RadiusEditor({ device, onSaved }: { device: Device; onSaved?: () => void }) {
  const [radius, setRadius] = useState<string>(device.alert_radius_m != null ? String(device.alert_radius_m) : '');
  const [msg, setMsg] = useState('');

  async function save() {
    setMsg('');
    const n = radius.trim() === '' ? null : Number(radius);
    if (n !== null && (!Number.isFinite(n) || n <= 0)) { setMsg('הזינו מספר חיובי או השאירו ריק'); return; }
    try {
      await api(`/api/devices/${device.id}/alert-radius`, { method: 'PUT', body: JSON.stringify({ alertRadiusM: n }) });
      setMsg(n === null ? 'הוסר הרדיוס האישי ✓' : `נשמר: ${n} מ׳ ✓`);
      onSaved?.();
    } catch (err) { setMsg((err as Error).message); }
  }

  return (
    <div className="border rounded-lg p-2 bg-slate-50 text-sm">
      <div className="font-medium text-slate-700 mb-1">רדיוס לקבלת קריאות · #{device.id}</div>
      <div className="flex items-center gap-2">
        <input type="number" min={100} step={100} placeholder="ללא הגבלה" value={radius}
          onChange={(e) => setRadius(e.target.value)} className="flex-1 border rounded px-2 py-1 text-sm" />
        <span className="text-xs text-slate-500">מ׳</span>
        <button type="button" onClick={save} className="bg-lora text-white px-3 py-1 rounded text-sm font-semibold">שמור</button>
      </div>
      <p className="text-xs text-slate-500 mt-1">תקבלו קריאות רק בתוך המרחק הזה (ובתוך הרדיוס הכללי). ריק = ללא הגבלה אישית.</p>
      {msg && <p className="text-xs text-slate-600 mt-1">{msg}</p>}
    </div>
  );
}

// ---------- מסך התראה נכנסת ----------
function AlertScreen({ responder, isChosen, routeKm, etaMin, accept, decline }: any) {
  return (
    <div className="absolute inset-0 bg-emergency text-white flex flex-col items-center justify-center gap-5 p-6 text-center">
      <div className="text-xs bg-white/20 px-3 py-1 rounded-full">התראה רועשת · מתגברת על "נא לא להפריע"</div>
      <div className="text-6xl alert-pulse rounded-full">🚨</div>
      <div>
        <h2 className="text-2xl font-extrabold">קריאת מצוקה!</h2>
        <p className="opacity-90 mt-1">דרוש דפיברילטור בדחיפות בקרבתך</p>
      </div>
      <div className="bg-white/15 rounded-xl p-3 text-sm w-full">
        <p>מרחק: <b>{responder.distance_m} מ׳</b>{etaMin ? <> · זמן משוער: <b>{etaMin} דק׳</b></> : null}</p>
        <p>{responder.has_lora ? `המכשיר שלך: LoRa · סוללה ${responder.battery_pct ?? '—'}%` : 'המכשיר שלך: ללא LoRa'}</p>
        {!isChosen && <p className="text-amber-200 text-xs mt-1">מתנדב אחר נבחר כראשי — אתה גיבוי</p>}
      </div>
      <div className="w-full grid grid-cols-2 gap-3 mt-2">
        <button onClick={decline} className="bg-white/20 py-3 rounded-xl font-bold">לא זמין</button>
        <button onClick={accept} className="bg-white text-emergency py-3 rounded-xl font-extrabold">אני בדרך! 🚴</button>
      </div>
    </div>
  );
}

// ---------- מסך ניווט ----------
function NavScreen({ from, to, route, offline, setOffline, routeKm, etaMin, isChosen, routeSource, ackErr, onArrived }: any) {
  // התווית משקפת את מקור המסלול בפועל: 'ors' = שבילי אופניים אמיתיים, אחרת קו אווירי.
  // כך לא נטען "שבילי אופניים" כשבעצם צוייר קו ישר (חסר מפתח ORS או שהניתוב נכשל).
  const dist = `${routeKm} ק"מ${etaMin ? ` · ${etaMin} דק׳` : ''}`;
  const routeLabel = !isChosen
    ? 'מסלול ישיר (גיבוי)'
    : routeSource === 'ors'
      ? `${dist} · שבילי אופניים`
      : `${dist} · קו אווירי (אין ניתוב זמין)`;
  return (
    <div className="absolute inset-0 flex flex-col">
      {/* פס ניווט עליון (סגנון Waze) */}
      <div className="bg-blue-600 text-white px-4 py-2 flex items-center justify-between">
        <div>
          <div className="font-bold">ניווט לזירה</div>
          <div className="text-xs opacity-90">{routeLabel}</div>
        </div>
        <button onClick={() => setOffline((v: boolean) => !v)}
          className={`text-xs px-2 py-1 rounded-lg ${offline ? 'bg-amber-400 text-black' : 'bg-white/20'}`}>
          {offline ? '📡 מצב LoRa' : '📶 סלולרי'}
        </button>
      </div>

      {/* אזהרה אם עדכון המוקד נכשל */}
      {ackErr && <div className="bg-red-100 text-red-800 text-xs px-3 py-1.5 text-center">{ackErr}</div>}

      {/* באנר גיבוי LoRa */}
      {offline && (
        <div className="bg-amber-100 text-amber-800 text-xs px-3 py-1.5 text-center">
          אין קליטה סלולרית · מפה אופליין · המיקום התקבל דרך רשת LoRa (Bluetooth)
        </div>
      )}

      <div className="flex-1">
        <NavMap from={from} to={to} route={route} offline={offline} />
      </div>

      <button onClick={onArrived} className="bg-green-600 text-white py-3 font-bold">הגעתי לזירה ✓</button>
    </div>
  );
}

// ---------- מסך הגעה ----------
function ArrivedScreen({ onReset }: any) {
  return (
    <div className="p-6 h-full flex flex-col items-center justify-center text-center gap-4">
      <div className="text-6xl">✅</div>
      <h2 className="text-xl font-bold">הגעת לזירה!</h2>
      <p className="text-slate-500 text-sm">התחל בהחייאה ובהפעלת הדפיברילטור. המוקד עודכן שהגעת.</p>
      <button onClick={onReset} className="mt-4 bg-slate-800 text-white px-6 py-2.5 rounded-xl font-bold">חזרה למסך הראשי</button>
    </div>
  );
}

// תווית שדה קומפקטית לטופס ההרשמה שבאפליקציה (עדיף על placeholder בלבד).
const regInput = 'w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-lora';

function RegField({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold text-slate-700 mb-1">
        {label}{required && <span className="text-emergency"> *</span>}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-slate-400 mt-1">{hint}</span>}
    </label>
  );
}

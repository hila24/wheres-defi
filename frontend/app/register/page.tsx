'use client'; // דף אינטראקטיבי עם state וטופס — חייב לרוץ בצד הלקוח.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { api } from '@/lib/api';
import type { Point } from '@/components/TrackPicker';

// מפת בחירת המסלול נטענת דינמית ובלי SSR (Leaflet ניגש ל-window).
const TrackPicker = dynamic(() => import('@/components/TrackPicker'), {
  ssr: false,
  loading: () => <div className="h-full grid place-items-center text-slate-400">טוען מפה…</div>,
});

// שלוש הקטגוריות הזכאיות (תואם לאכיפה בשרת וב-DB) — מוצגות ככרטיסי בחירה, לא כרשימה נפתחת.
const CATEGORIES = [
  {
    value: 'defib_with_lora',
    emoji: '❤️‍🔥',
    label: 'דפיברילטור + מכשיר LoRa',
    sub: 'הצירוף המלא — המערכת רואה אותך בזמן אמת גם באזורים בלי קליטה.',
  },
  {
    value: 'defib_no_lora',
    emoji: '❤️',
    label: 'דפיברילטור נייד בלבד',
    sub: 'ההתראה תגיע בסלולר, והמיקום יוערך לפי המסלול שסימנת.',
  },
  {
    value: 'lora_only',
    emoji: '📡',
    label: 'מכשיר LoRa בלבד',
    sub: 'אין לך דפיברילטור? המכשיר שלך יהיה ממסר שמעביר קריאות של אחרים.',
  },
];

// אפשרויות הרדיוס — במקום לחשוף למשתמש "3000" כמספר גולמי.
const RADIUS_OPTIONS = [
  { m: 1000, label: '1 ק״מ', sub: 'השכונה' },
  { m: 3000, label: '3 ק״מ', sub: 'מומלץ' },
  { m: 5000, label: '5 ק״מ', sub: 'אזור רחב' },
];

export default function RegisterPage() {
  const [form, setForm] = useState({ firstName: '', lastName: '', phone: '', category: 'defib_with_lora', loraId: '' });
  const [track, setTrack] = useState<Point[]>([]);      // המסלול המתוכנן (לוחצים על המפה)
  const [trackSpeed, setTrackSpeed] = useState(15);      // מהירות משוערת בקמ"ש (ל-dead-reckoning)
  const [alertRadius, setAlertRadius] = useState(3000);  // רדיוס אישי: מאיזה מרחק לקבל קריאות מצוקה (מטרים)
  const [customRadius, setCustomRadius] = useState(false);
  // מיקום ה-GPS של הדפדפן. 'idle' → טרם ביקשנו, 'denied' → המשתמש סירב או שאין GPS.
  const [geo, setGeo] = useState<{ lat: number; lon: number } | null>(null);
  const [geoState, setGeoState] = useState<'loading' | 'ok' | 'denied'>('loading');
  const [error, setError] = useState('');
  const [done, setDone] = useState<string | null>(null); // שם הנרשם — מציג מסך אישור במקום הטופס

  // האם הקטגוריה הנוכחית דורשת מזהה LoRa?
  const needsLora = form.category === 'defib_with_lora' || form.category === 'lora_only';
  // בעלי דפיברילטור יכולים להגדיר מסלול מתוכנן (המפתח להערכת מיקום כשאין GPS/שידור).
  const canTrack = form.category === 'defib_with_lora' || form.category === 'defib_no_lora';

  // מבקשים מיקום פעם אחת בעליית הדף. אם התקבל — מסמנים אותו כנקודה הראשונה,
  // כך שהמפה מציגה סיכה וגם השרת מקבל מיקום אמיתי במקום ברירת מחדל.
  useEffect(() => {
    if (!('geolocation' in navigator)) { setGeoState('denied'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        setGeo(p);
        setGeoState('ok');
        setTrack((prev) => (prev.length === 0 ? [p] : prev));
      },
      () => setGeoState('denied'),
      { timeout: 10_000 }
    );
  }, []);

  function reset() {
    setForm({ firstName: '', lastName: '', phone: '', category: 'defib_with_lora', loraId: '' });
    setTrack([]);
    setAlertRadius(3000);
    setCustomRadius(false);
    setDone(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      // שולחים גם את המסלול והמהירות; נקודת ההתחלה (track[0]) תשמש כמיקום המכשיר.
      // המיקום: הנקודה שסומנה על המפה קודמת ל-GPS. אם אין אף אחד מהם — לא שולחים,
      // אחרת השרת היה נופל לברירת מחדל (מרכז תל אביב) ומציב את כולם באותה נקודה.
      const point = track[0] ?? geo;
      if (canTrack && !point) {
        setError('צריך מיקום אחד לפחות — אשרו איתור אוטומטי או סמנו על המפה');
        return;
      }
      const payload = {
        ...form,
        lat: point?.lat,
        lon: point?.lon,
        track: canTrack && track.length >= 1 ? track : undefined,
        trackSpeedKmh: canTrack && track.length >= 2 ? trackSpeed : undefined,
        // רדיוס אישי רלוונטי רק לבעלי דפיברילטור (הם שנדגמים ב-geo-fencing).
        alertRadiusM: canTrack && alertRadius > 0 ? alertRadius : undefined,
      };
      await api('/api/register', { method: 'POST', body: JSON.stringify(payload) });
      setDone(form.firstName);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (done) return <Success name={done} onAgain={reset} />;

  return (
    <div className="grid lg:grid-cols-3 gap-6 items-start">
      {/* ===== הטופס ===== */}
      <section className="lg:col-span-2 bg-white rounded-2xl shadow-sm overflow-hidden">
        <header className="relative overflow-hidden bg-gradient-to-br from-rose-600 via-red-500 to-orange-500 text-white p-7 md:p-10">
          <div className="absolute inset-0 opacity-20"><Dots /></div>
          <div className="relative">
            <span className="inline-block bg-white/20 backdrop-blur text-xs font-bold px-3 py-1 rounded-full mb-3">הצטרפות למיזם</span>
            <h1 className="font-display text-3xl md:text-4xl leading-tight">נרשמים פעם אחת. אחר כך רק צריך להיות שם.</h1>
            <p className="mt-3 text-white/90">בלי סיסמה ובלי אפליקציה להתקין — שם, טלפון, וזה הכל.</p>
          </div>
        </header>

        <form onSubmit={submit} className="p-6 md:p-10 space-y-10">
          {/* ---------- 1 ---------- */}
          <Step n="1" title="מי אתם" sub="כדי שנדע למי לצלצל כשקורה אירוע קרוב אליכם.">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="שם פרטי" required>
                <input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={input} />
              </Field>
              <Field label="שם משפחה">
                <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className={input} />
              </Field>
            </div>
            <Field label="מספר נייד" required hint="אליו תישלח ההתראה. לא מוצג לשאר המתנדבים.">
              <input required type="tel" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={`${input} text-right`} placeholder="050-0000000" />
            </Field>
          </Step>

          {/* ---------- 2 ---------- */}
          <Step n="2" title="מה אתם מביאים לרשת" sub="אפשר להצטרף גם בלי דפיברילטור — מכשיר LoRa לבד כבר מרחיב את הכיסוי.">
            <div className="space-y-3">
              {CATEGORIES.map((c) => {
                const active = form.category === c.value;
                return (
                  <label key={c.value}
                    className={`flex gap-4 items-start border rounded-xl p-4 cursor-pointer transition
                      ${active ? 'border-emergency bg-rose-50 ring-1 ring-emergency' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}>
                    <input type="radio" name="category" value={c.value} checked={active}
                      onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 accent-emergency w-4 h-4" />
                    <span className="text-2xl leading-none">{c.emoji}</span>
                    <span className="flex-1">
                      <span className="block font-bold text-slate-900">{c.label}</span>
                      <span className="block text-sm text-slate-500 mt-0.5 leading-relaxed">{c.sub}</span>
                    </span>
                  </label>
                );
              })}
            </div>

            {/* שדה LoRa ID מופיע רק כשהקטגוריה דורשת אותו */}
            {needsLora && (
              <Field label="מזהה LoRa (DevEUI)" required hint="מודפס על גב המכשיר, או מופיע באפליקציית Meshtastic תחת Node Info.">
                <input required dir="ltr" value={form.loraId} onChange={(e) => setForm({ ...form, loraId: e.target.value })}
                  className={`${input} text-right`} placeholder="DEV-1234" />
              </Field>
            )}
          </Step>

          {/* ---------- 3 ---------- */}
          {canTrack && (
            <Step n="3" title="איפה אתם ומאיזה מרחק לקרוא לכם" sub="בלי מיקום המערכת לא יכולה לדעת אם אתם קרובים לאירוע.">
              <GeoNotice state={geoState} geo={geo} marked={track.length > 0 && track[0] !== geo} />

              <div className="flex flex-wrap gap-2">
                {RADIUS_OPTIONS.map((r) => {
                  const active = !customRadius && alertRadius === r.m;
                  return (
                    <button key={r.m} type="button"
                      onClick={() => { setAlertRadius(r.m); setCustomRadius(false); }}
                      className={`px-5 py-3 rounded-xl border text-right transition
                        ${active ? 'border-emergency bg-rose-50 ring-1 ring-emergency' : 'border-slate-200 hover:bg-slate-50'}`}>
                      <span className="block font-bold">{r.label}</span>
                      <span className="block text-xs text-slate-500">{r.sub}</span>
                    </button>
                  );
                })}
                <button type="button" onClick={() => setCustomRadius(true)}
                  className={`px-5 py-3 rounded-xl border transition
                    ${customRadius ? 'border-emergency bg-rose-50 ring-1 ring-emergency' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <span className="block font-bold">מרחק אחר</span>
                  <span className="block text-xs text-slate-500">לפי בחירה</span>
                </button>
              </div>

              {customRadius && (
                <div className="flex items-center gap-2 mt-3">
                  <input type="number" min={100} step={100} value={alertRadius} autoFocus
                    onChange={(e) => setAlertRadius(Number(e.target.value))} className={`${input} max-w-[10rem]`} />
                  <span className="text-slate-500 text-sm">מטרים</span>
                </div>
              )}

              <p className="text-xs text-slate-500 mt-3">אפשר לשנות בכל שלב. המוקד מגדיר גם רדיוס כללי משלו לכל אירוע.</p>

              {/* מסלול מתוכנן (אופציונלי) — הבסיס להערכת מיקום כשאין GPS/שידור */}
              <div className="mt-7 border border-slate-200 rounded-xl overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-5 py-4 bg-slate-50 border-b border-slate-200">
                  <div>
                    <div className="font-bold text-slate-900">
                      המיקום שלכם, ואם תרצו — גם המסלול
                    </div>
                    <p className="text-sm text-slate-500 mt-1 max-w-xl leading-relaxed">
                      <b>הלחיצה הראשונה על המפה קובעת איפה אתם.</b> אם ה-GPS כבר איתר אותכם, הסיכה מסומנת —
                      ולחיצה חדשה תוסיף נקודה. לחיצות נוספות מציירות את המסלול הקבוע שלכם, וכך גם בלי שידור
                      חי המערכת מעריכה איפה אתם לפי הזמן שחלף.
                    </p>
                  </div>
                  {track.length > 0 && (
                    <button type="button" onClick={() => setTrack([])}
                      className="shrink-0 text-sm text-emergency hover:underline whitespace-nowrap">נקה מסלול</button>
                  )}
                </div>
                <div className="h-72">
                  <TrackPicker points={track} onAdd={(p) => setTrack((prev) => [...prev, p])} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm border-t border-slate-200">
                  <span className={track.length ? 'text-slate-700 font-medium' : 'text-slate-400'}>
                    {track.length === 0 ? 'טרם סומן מיקום — לחצו על המפה' : track.length === 1 ? 'המיקום סומן ✓ (לחצו עוד כדי לצייר מסלול)' : `${track.length} נקודות — מסלול מסומן ✓`}
                  </span>
                  {track.length >= 2 && (
                    <label className="flex items-center gap-2 text-slate-500">
                      קצב משוער
                      <input type="number" value={trackSpeed} onChange={(e) => setTrackSpeed(Number(e.target.value))}
                        className="w-16 border border-slate-300 rounded-lg px-2 py-1 text-center" />
                      קמ״ש
                    </label>
                  )}
                </div>
                {/* מסביר את המתח בין המסך למפרט: אם LoRa משדר מיקום, למה לסמן? */}
                <p className="px-5 py-2.5 text-xs text-slate-400 border-t border-slate-100 leading-relaxed">
                  זו נקודת הפתיחה. אם יש לכם מכשיר LoRa — הוא יעדכן את המיקום לבד בכל ציוץ.
                  בלי LoRa, המיקום והמסלול שסימנתם הם הבסיס להערכת מיקומכם.
                </p>
              </div>
            </Step>
          )}

          {/* ---------- שליחה ---------- */}
          <div className="pt-2 border-t border-slate-100">
            {error && (
              <p className="mb-4 flex items-start gap-2 bg-rose-50 text-rose-700 text-sm rounded-lg p-3">
                <span aria-hidden>⚠️</span>{error}
              </p>
            )}
            <button type="submit"
              className="w-full bg-emergency text-white py-4 rounded-xl font-bold text-lg hover:opacity-90 transition shadow-sm">
              סיימתי — צרפו אותי לרשת
            </button>
            <p className="text-center text-xs text-slate-400 mt-3">
              בלי סיסמה · אפשר להסיר את עצמכם בכל רגע · הטלפון לא נחשף לשאר המתנדבים
            </p>
          </div>
        </form>
      </section>

      {/* ===== צד — מה קורה אחרי, ולמה זה חשוב ===== */}
      <aside className="space-y-4 lg:sticky lg:top-6">
        <div className="bg-white rounded-2xl shadow-sm p-6">
          <h2 className="font-display text-xl mb-4">מה קורה אחרי ההרשמה</h2>
          <ol className="space-y-4">
            {[
              ['נכנסים למפה', 'המכשיר שלכם מופיע במפת המוקד ומשתתף בחיפוש המתנדב הקרוב.'],
              ['מקבלים קריאה', 'כשיש אירוע ברדיוס שבחרתם — הטלפון מצלצל בקול, גם במצב שקט.'],
              ['בוחרים אם לצאת', 'לוחצים "אני בדרך" ומקבלים ניווט, או "לא זמין" והמערכת עוברת לבא בתור.'],
            ].map(([t, s], i) => (
              <li key={t} className="flex gap-3">
                <span className="shrink-0 w-7 h-7 rounded-full bg-rose-100 text-emergency font-bold text-sm grid place-items-center">{i + 1}</span>
                <span>
                  <span className="block font-semibold text-slate-800">{t}</span>
                  <span className="block text-sm text-slate-500 leading-relaxed mt-0.5">{s}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="bg-slate-900 text-white rounded-2xl p-6">
          <p className="font-display text-lg leading-snug">כל דקה בלי דפיברילציה מורידה את סיכויי ההישרדות ב-7%–10%.</p>
          <p className="text-slate-300 text-sm mt-3">
            אתם לא צריכים להיות פרמדיקים — רק להיות קרובים.
          </p>
          <Link href="/marketing/join" className="inline-block mt-4 text-sm font-semibold text-rose-300 hover:text-white">
            למה הקמנו את הרשת →
          </Link>
        </div>
      </aside>
    </div>
  );
}


// ---------- הודעת מיקום ----------
// עונה על "איך המערכת יודעת איפה אני": מציגה את מה שה-GPS החזיר,
// ומבהירה שאפשר לתקן בלחיצה על המפה. בלי זה השרת נפל לברירת מחדל שקטה.
function GeoNotice({ state, geo, marked }: { state: 'loading' | 'ok' | 'denied'; geo: { lat: number; lon: number } | null; marked: boolean }) {
  if (state === 'loading') {
    return (
      <p className="flex items-center gap-2 text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
        <span aria-hidden>📍</span> מאתרים אותך…
      </p>
    );
  }
  if (state === 'denied') {
    return (
      <p className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
        <span aria-hidden>📍</span>
        <span>לא הצלחנו לאתר אותך אוטומטית. <b>סמנו את מיקומכם על המפה למטה</b> — בלי זה לא נוכל לדעת אם אתם קרובים לאירוע.</span>
      </p>
    );
  }
  return (
    <p className="flex items-start gap-2 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
      <span aria-hidden>📍</span>
      <span>
        {marked ? 'המיקום שסימנתם על המפה יישמר.' : <>לפי ה-GPS שלכם אתם כאן: <b dir="ltr">{geo?.lat.toFixed(4)}, {geo?.lon.toFixed(4)}</b>.</>}
        {' '}אם אתם בדרך כלל במקום אחר — <b>לחצו על המפה</b> וסמנו אותו.
      </span>
    </p>
  );
}

// ---------- מסך אישור (מחליף את הטופס) ----------
function Success({ name, onAgain }: { name: string; onAgain: () => void }) {
  return (
    <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm overflow-hidden">
      <div className="bg-gradient-to-br from-emerald-600 via-green-500 to-teal-500 text-white p-8 md:p-10 text-center">
        <div className="w-16 h-16 mx-auto rounded-full bg-white/20 grid place-items-center text-3xl mb-4">✓</div>
        <h1 className="font-display text-3xl md:text-4xl">{name ? `${name}, אתם בפנים.` : 'אתם בפנים.'}</h1>
        <p className="mt-3 text-white/90">המכשיר שלכם נוסף לרשת ומשתתף מעכשיו בחיפוש המתנדב הקרוב.</p>
      </div>
      <div className="p-7 md:p-9">
        <h2 className="font-bold text-slate-900 mb-3">מה כדאי לעשות עכשיו</h2>
        <ul className="space-y-2 text-slate-600">
          <li>· ודאו שהצלצול בטלפון פעיל — ההתראה מתגברת על מצב שקט.</li>
          <li>· ודאו שמכשיר ה-LoRa דלוק ומשדר (נורית ירוקה מהבהבת).</li>
          <li>· בקרו במפת המצוקה כדי לראות איך נראית קריאה אמיתית.</li>
        </ul>
        <div className="flex flex-wrap gap-3 mt-7">
          <Link href="/distress" className="bg-emergency text-white px-5 py-3 rounded-xl font-semibold hover:opacity-90">
            למפת המצוקה →
          </Link>
          <button onClick={onAgain} className="border border-slate-300 text-slate-600 px-5 py-3 rounded-xl hover:bg-slate-50">
            לרשום עוד מישהו
          </button>
          <Link href="/" className="border border-slate-300 text-slate-600 px-5 py-3 rounded-xl hover:bg-slate-50">
            דף הבית
          </Link>
        </div>
      </div>
    </div>
  );
}

const input = 'w-full border border-slate-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-lora focus:border-lora transition';

// שלב ממוספר — מחלק את הטופס לשלושה חלקים במקום רשימה שטוחה של שדות.
function Step({ n, title, sub, children }: { n: string; title: string; sub: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="w-full mb-1">
        <span className="flex items-center gap-3">
          <span className="w-8 h-8 shrink-0 rounded-full bg-slate-900 text-white font-bold text-sm grid place-items-center">{n}</span>
          <span className="font-display text-2xl text-slate-900">{title}</span>
        </span>
        <span className="block text-sm text-slate-500 mt-2 ms-11">{sub}</span>
      </legend>
      {children}
    </fieldset>
  );
}

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold text-slate-700 mb-1.5">
        {label}{required && <span className="text-emergency"> *</span>}
      </span>
      {children}
      {hint && <span className="block text-xs text-slate-400 mt-1.5">{hint}</span>}
    </label>
  );
}

// רקע נקודות עדין לכותרת
function Dots() {
  return (
    <svg width="100%" height="100%" aria-hidden>
      <defs>
        <pattern id="reg-dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="2" fill="#fff" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#reg-dots)" />
    </svg>
  );
}

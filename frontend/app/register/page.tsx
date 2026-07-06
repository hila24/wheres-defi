'use client'; // דף אינטראקטיבי עם state וטופס — חייב לרוץ בצד הלקוח.
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { api } from '@/lib/api';
import type { Point } from '@/components/TrackPicker';

// מפת בחירת המסלול נטענת דינמית ובלי SSR (Leaflet ניגש ל-window).
const TrackPicker = dynamic(() => import('@/components/TrackPicker'), {
  ssr: false,
  loading: () => <div className="h-full grid place-items-center text-slate-400">טוען מפה…</div>,
});

// שלוש הקטגוריות הזכאיות (תואם לאכיפה בשרת וב-DB).
const CATEGORIES = [
  { value: 'defib_with_lora', label: 'בעל דפיברילטור נייד + מכשיר LoRa' },
  { value: 'defib_no_lora', label: 'בעל דפיברילטור נייד (ללא LoRa)' },
  { value: 'lora_only', label: 'מתנדב עם LoRa בלבד (מגביר רשת)' },
];

export default function RegisterPage() {
  const [form, setForm] = useState({ firstName: '', lastName: '', phone: '', category: 'defib_with_lora', loraId: '' });
  const [track, setTrack] = useState<Point[]>([]);      // המסלול המתוכנן (לוחצים על המפה)
  const [trackSpeed, setTrackSpeed] = useState(15);      // מהירות משוערת בקמ"ש (ל-dead-reckoning)
  const [alertRadius, setAlertRadius] = useState(3000);  // רדיוס אישי: מאיזה מרחק לקבל קריאות מצוקה (מטרים)
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // האם הקטגוריה הנוכחית דורשת מזהה LoRa?
  const needsLora = form.category === 'defib_with_lora' || form.category === 'lora_only';
  // בעלי דפיברילטור יכולים להגדיר מסלול מתוכנן (המפתח להערכת מיקום כשאין GPS/שידור).
  const canTrack = form.category === 'defib_with_lora' || form.category === 'defib_no_lora';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    try {
      // שולחים גם את המסלול והמהירות; נקודת ההתחלה (track[0]) תשמש כמיקום המכשיר.
      const payload = {
        ...form,
        track: canTrack && track.length >= 1 ? track : undefined,
        trackSpeedKmh: canTrack && track.length >= 2 ? trackSpeed : undefined,
        // רדיוס אישי רלוונטי רק לבעלי דפיברילטור (הם שנדגמים ב-geo-fencing).
        alertRadiusM: canTrack && alertRadius > 0 ? alertRadius : undefined,
      };
      await api('/api/register', { method: 'POST', body: JSON.stringify(payload) });
      setStatus({ type: 'ok', msg: 'נרשמת בהצלחה! תודה שהצטרפת לרשת מצילת החיים 💙' });
      setForm({ firstName: '', lastName: '', phone: '', category: 'defib_with_lora', loraId: '' });
      setTrack([]);
      setAlertRadius(3000);
    } catch (err) {
      setStatus({ type: 'err', msg: (err as Error).message });
    }
  }

  return (
    <div className="max-w-lg mx-auto bg-white rounded-xl p-6 shadow-sm">
      <h1 className="text-2xl font-bold mb-1">רישום למיזם</h1>
      <p className="text-slate-600 text-sm mb-4">ללא סיסמה — רק פרטי קשר בסיסיים. שדות עם * הם חובה.</p>

      <form onSubmit={submit} className="space-y-4">
        <Field label="שם פרטי *">
          <input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={input} />
        </Field>
        <Field label="שם משפחה">
          <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className={input} />
        </Field>
        <Field label="מספר נייד *">
          <input required type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={input} placeholder="050-0000000" />
        </Field>
        <Field label="סוג ההצטרפות">
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={input}>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </Field>
        {/* שדה LoRa ID מופיע רק כשהקטגוריה דורשת אותו */}
        {needsLora && (
          <Field label="מזהה LoRa (DevEUI) *">
            <input required value={form.loraId} onChange={(e) => setForm({ ...form, loraId: e.target.value })} className={input} placeholder="DEV-1234" />
          </Field>
        )}

        {/* רדיוס אישי — מאיזה מרחק המתנדב מוכן לקבל קריאות מצוקה */}
        {canTrack && (
          <Field label="רדיוס לקבלת קריאות (מטרים)">
            <input
              type="number" min={100} step={100} value={alertRadius}
              onChange={(e) => setAlertRadius(Number(e.target.value))}
              className={input}
            />
            <span className="block text-xs text-slate-500 mt-1">
              תקבלו התראה רק על מצוקה בתוך המרחק הזה מכם (ובתוך הרדיוס הכללי שהמוקד מגדיר).
            </span>
          </Field>
        )}

        {/* מסלול מתוכנן (אופציונלי) — הבסיס להערכת מיקום כשאין GPS/שידור */}
        {canTrack && (
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">מסלול מתוכנן (אופציונלי)</span>
              {track.length > 0 && (
                <button type="button" onClick={() => setTrack([])} className="text-xs text-red-600">נקה מסלול</button>
              )}
            </div>
            <p className="text-xs text-slate-500">
              לחצו על המפה כדי לסמן את מסלול הרכיבה/הטיול המתוכנן. הנקודה הראשונה = מיקום ההתחלה שלכם.
              כך, גם אם ה-GPS או השידור לא יהיו זמינים, המערכת תעריך את מיקומכם לאורך המסלול לפי הזמן שחלף.
            </p>
            <div className="h-56 rounded-lg overflow-hidden">
              <TrackPicker points={track} onAdd={(p) => setTrack((prev) => [...prev, p])} />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{track.length === 0 ? 'טרם סומן מסלול' : `${track.length} נקודות סומנו`}</span>
              {track.length >= 2 && (
                <label className="flex items-center gap-1">
                  מהירות משוערת (קמ"ש):
                  <input type="number" value={trackSpeed} onChange={(e) => setTrackSpeed(Number(e.target.value))} className="w-16 border rounded px-2 py-0.5" />
                </label>
              )}
            </div>
          </div>
        )}

        <button type="submit" className="w-full bg-emergency text-white py-2.5 rounded-lg font-semibold hover:opacity-90">
          הרשמה
        </button>
      </form>

      {status && (
        <div className={`mt-4 p-3 rounded-lg text-sm ${status.type === 'ok' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
          {status.msg}
        </div>
      )}
    </div>
  );
}

const input = 'w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-lora';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-slate-700 mb-1">{label}</span>
      {children}
    </label>
  );
}

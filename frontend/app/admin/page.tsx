'use client';
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api, API_BASE } from '@/lib/api';
import { login, refresh, logout, authFetch, getToken } from '@/lib/adminAuth';

// ===== טיפוסים =====
interface UserRow { id: number; first_name: string; last_name: string | null; phone: string; category: string; created_at: string; }
interface DeviceRow { id: number; label: string | null; has_lora: boolean; battery_pct: number | null; is_working: boolean; lat: number; lon: number; owner_first_name: string; }
interface MarketingDoc { slug: string; title: string; body: string; }

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);

  // בעליית הדף מנסים refresh — אם קיים cookie תקף, נכנסים בלי להקליד סיסמה שוב.
  useEffect(() => {
    refresh().then((ok) => { setAuthed(ok); setChecking(false); });
  }, []);

  if (checking) return <p className="text-slate-400">בודק הרשאות…</p>;
  if (!authed) return <LoginForm onSuccess={() => setAuthed(true)} />;
  return <AdminDashboard onLogout={async () => { await logout(); setAuthed(false); }} />;
}

// ===== טופס התחברות =====
function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const [username, setUsername] = useState('micha');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    try { await login(username, password); onSuccess(); }
    catch (e) { setErr((e as Error).message); }
  }

  return (
    <div className="max-w-sm mx-auto bg-white rounded-xl p-6 shadow-sm">
      <h1 className="text-2xl font-bold mb-4">כניסת אדמין</h1>
      <form onSubmit={submit} className="space-y-3">
        <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="שם משתמש" className={inp} />
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="סיסמה" className={inp} />
        <button className="w-full bg-slate-800 text-white py-2 rounded-lg font-semibold">כניסה</button>
      </form>
      {err && <p className="text-red-600 text-sm mt-3">{err}</p>}
      <p className="text-xs text-slate-400 mt-3">רמז לפרויקט: micha / 1234</p>
    </div>
  );
}

// ===== לוח הבקרה =====
function AdminDashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<'alerts' | 'cms' | 'users' | 'devices' | 'sim'>('alerts');
  const tabs = [
    { id: 'alerts', label: 'אזעקות' },
    { id: 'cms', label: 'דפי שיווק' },
    { id: 'users', label: 'נרשמים' },
    { id: 'devices', label: 'מכשירים' },
    { id: 'sim', label: 'סימולטור' },
  ] as const;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">לוח בקרה — אדמין</h1>
        <button onClick={onLogout} className="text-sm text-slate-500 hover:text-red-600">התנתקות</button>
      </div>
      <div className="flex gap-2 border-b">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === t.id ? 'border-lora text-lora' : 'border-transparent text-slate-500'}`}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'alerts' && <AlertsTab />}
      {tab === 'cms' && <CmsTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'devices' && <DevicesTab />}
      {tab === 'sim' && <SimulatorTab />}
    </div>
  );
}

// ----- טאב אזעקות (כל האירועים, כולל SOS ממטיילים) -----
function AlertsTab() {
  const [incidents, setIncidents] = useState<any[]>([]);
  const [err, setErr] = useState('');
  const reload = () => api<any[]>('/api/incidents')
    .then((r) => { setIncidents(r); setErr(''); })
    .catch((e: Error) => setErr(e.message));
  useEffect(() => {
    reload();
    // עדכון בזמן אמת: כל אירוע חדש (ידני או SOS ממטייל) נכנס מיד לרשימה.
    const socket = io(API_BASE, { withCredentials: true });
    socket.on('incident:new', () => reload());
    return () => { socket.close(); };
  }, []);

  return (
    <div className="bg-white rounded-xl shadow-sm overflow-hidden">
      <div className="px-3 py-2 text-sm text-slate-500 border-b">סה"כ {incidents.length} אזעקות (מתעדכן בזמן אמת)</div>
      {err && <p className="text-red-600 text-sm p-3 border-b">{err}</p>}
      <table className="w-full text-sm text-right">
        <thead className="bg-slate-100 text-slate-600">
          <tr><th className="p-2">זמן</th><th className="p-2">מקור</th><th className="p-2">מיקום</th><th className="p-2">מתנדבים</th><th className="p-2">סטטוס</th></tr>
        </thead>
        <tbody>
          {incidents.map((inc) => (
            <tr key={inc._id} className="border-t">
              <td className="p-2">{new Date(inc.createdAt).toLocaleString('he-IL')}</td>
              <td className="p-2">{inc.source === 'hiker' ? `🥾 SOS · ${inc.hikerName ?? ''}` : '📍 ידני'}</td>
              <td className="p-2 text-xs">{inc.location?.lat?.toFixed(3)}, {inc.location?.lon?.toFixed(3)}</td>
              <td className="p-2">{inc.respondersFound ?? 0}</td>
              <td className="p-2 text-xs">{inc.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ----- טאב CMS -----
function CmsTab() {
  const [pages, setPages] = useState<MarketingDoc[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { api<MarketingDoc[]>('/api/marketing').then(setPages).catch((e: Error) => setErr(e.message)); }, []);

  async function save(p: MarketingDoc) {
    try {
      await authFetch(`/api/marketing/${p.slug}`, { method: 'PUT', body: JSON.stringify({ title: p.title, body: p.body }) });
      setMsg(`הדף "${p.slug}" נשמר ✓`);
      setErr('');
    } catch (e) {
      setErr((e as Error).message); // בלי זה, שמירה שנכשלה נראית כמו שמירה שלא נלחצה
      return;
    }
    setTimeout(() => setMsg(''), 2000);
  }

  return (
    <div className="space-y-4">
      {msg && <p className="text-green-600 text-sm">{msg}</p>}
      {err && <p className="text-red-600 text-sm">{err}</p>}
      {pages.map((p, i) => (
        <div key={p.slug} className="bg-white rounded-xl p-4 shadow-sm space-y-2">
          <div className="text-xs text-slate-400">slug: {p.slug}</div>
          <input value={p.title} onChange={(e) => setPages(pages.map((x, j) => j === i ? { ...x, title: e.target.value } : x))} className={inp} />
          <textarea value={p.body} onChange={(e) => setPages(pages.map((x, j) => j === i ? { ...x, body: e.target.value } : x))} className={`${inp} h-24`} />
          <button onClick={() => save(p)} className="bg-lora text-white px-4 py-1.5 rounded-lg text-sm">שמירה</button>
        </div>
      ))}
    </div>
  );
}

// ----- טאב נרשמים -----
function UsersTab() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [err, setErr] = useState('');
  const reload = () => authFetch<UserRow[]>('/api/devices/users')
    .then((r) => { setUsers(r); setErr(''); })
    .catch((e: Error) => setErr(e.message));
  useEffect(() => { reload(); }, []);

  async function del(id: number) {
    if (!confirm('למחוק נרשם זה (וכל מכשיריו)?')) return;
    try {
      await authFetch(`/api/devices/user/${id}`, { method: 'DELETE' });
      setErr('');
      reload();
    } catch (e) {
      setErr((e as Error).message); // מחיקה שנכשלה השאירה את השורה בטבלה בלי הסבר
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-sm overflow-hidden">
      {err && <p className="text-red-600 text-sm p-3 border-b">{err}</p>}
      <table className="w-full text-sm text-right">
        <thead className="bg-slate-100 text-slate-600">
          <tr><th className="p-2">#</th><th className="p-2">שם</th><th className="p-2">טלפון</th><th className="p-2">קטגוריה</th><th className="p-2"></th></tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-t">
              <td className="p-2">{u.id}</td>
              <td className="p-2">{u.first_name} {u.last_name ?? ''}</td>
              <td className="p-2">{u.phone}</td>
              <td className="p-2 text-xs">{u.category}</td>
              <td className="p-2"><button onClick={() => del(u.id)} className="text-red-600 text-xs">מחיקה</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ----- טאב מכשירים -----
function DevicesTab() {
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [err, setErr] = useState('');
  const reload = () => api<DeviceRow[]>('/api/devices')
    .then((r) => { setDevices(r); setErr(''); })
    .catch((e: Error) => setErr(e.message));
  useEffect(() => { reload(); }, []);

  async function toggle(d: DeviceRow) {
    try {
      await authFetch(`/api/devices/${d.id}`, { method: 'PATCH', body: JSON.stringify({ is_working: !d.is_working }) });
      setErr('');
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-sm overflow-hidden">
      {err && <p className="text-red-600 text-sm p-3 border-b">{err}</p>}
      <table className="w-full text-sm text-right">
        <thead className="bg-slate-100 text-slate-600">
          <tr><th className="p-2">#</th><th className="p-2">בעלים</th><th className="p-2">LoRa</th><th className="p-2">סוללה</th><th className="p-2">תקין</th></tr>
        </thead>
        <tbody>
          {devices.map((d) => (
            <tr key={d.id} className="border-t">
              <td className="p-2">{d.id}</td>
              <td className="p-2">{d.owner_first_name}</td>
              <td className="p-2">{d.has_lora ? '✓' : '—'}</td>
              <td className="p-2">{d.battery_pct ?? '—'}{d.battery_pct !== null && d.battery_pct < 20 ? ' 🔋⚠️' : ''}</td>
              <td className="p-2"><button onClick={() => toggle(d)} className={`text-xs ${d.is_working ? 'text-green-600' : 'text-red-600'}`}>{d.is_working ? 'תקין' : 'מושבת'}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ----- טאב סימולטור -----
function SimulatorTab() {
  const [radius, setRadius] = useState(3000);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [chirp, setChirp] = useState({ defibId: 1, battery_pct: 15 });
  useEffect(() => { api<{ radiusMeters: number }>('/api/simulator/settings').then((s) => setRadius(s.radiusMeters)).catch(() => {}); }, []);

  function flash(m: string) { setErr(''); setMsg(m); setTimeout(() => setMsg(''), 3000); }

  async function saveRadius() {
    try {
      const saved = await authFetch<{ radiusMeters: number }>('/api/simulator/settings', {
        method: 'PUT', body: JSON.stringify({ radiusMeters: radius }),
      });
      // מציגים את מה שהשרת *באמת* שמר — הוא מצמיד לתחום חוקי, ויכול להחזיר ערך אחר.
      setRadius(saved.radiusMeters);
      flash(`רדיוס עודכן ל-${saved.radiusMeters} מ׳ ✓`);
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  async function sendChirp() {
    // authFetch (ולא api): הזרקת ציוץ משנה מיקום וסוללה של מכשיר אמיתי, ולכן הנתיב מוגן אדמין.
    try {
      await authFetch('/api/simulator/telemetry', { method: 'POST', body: JSON.stringify(chirp) });
      flash(`ציוץ LoRa נשלח למכשיר #${chirp.defibId} (סוללה ${chirp.battery_pct}%) ✓`);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      {msg && <p className="text-green-600 text-sm">{msg}</p>}
      {err && <p className="text-red-600 text-sm">{err}</p>}
      <div className="bg-white rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="font-bold">רדיוס ה-Geo-fencing (מטרים)</h3>
        <p className="text-xs text-slate-500">הרדיוס לפיו נדגמים מתנדבים סביב קריאת מצוקה.</p>
        <input type="number" value={radius} onChange={(e) => setRadius(Number(e.target.value))} className={inp} />
        <button onClick={saveRadius} className="bg-lora text-white px-4 py-1.5 rounded-lg text-sm">שמירה</button>
      </div>
      <div className="bg-white rounded-xl p-4 shadow-sm space-y-2">
        <h3 className="font-bold">הזרקת ציוץ LoRa (telemetry)</h3>
        <p className="text-xs text-slate-500">מדמה שידור ממכשיר. סוללה מתחת ל-20% מפעילה התראת תחזוקה בזמן אמת.</p>
        <div className="flex gap-2">
          <input type="number" value={chirp.defibId} onChange={(e) => setChirp({ ...chirp, defibId: Number(e.target.value) })} className={inp} placeholder="מזהה מכשיר" />
          <input type="number" value={chirp.battery_pct} onChange={(e) => setChirp({ ...chirp, battery_pct: Number(e.target.value) })} className={inp} placeholder="% סוללה" />
        </div>
        <button onClick={sendChirp} className="bg-slate-800 text-white px-4 py-1.5 rounded-lg text-sm">שליחת ציוץ</button>
      </div>
    </div>
  );
}

const inp = 'w-full border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-lora';

// דף שיווק ציבורי מעוצב — עוטף תוכן CMS (נערך ע"י האדמין) בעיצוב עשיר לפי נושא.
// כל האיורים הם SVG inline (ללא תמונות חיצוניות) — נטען מיד, עובד אופליין, ומתאים לצבעי המותג.
import Link from 'next/link';
import { API_BASE } from '@/lib/api';

export const dynamic = 'force-dynamic';

async function getPage(slug: string): Promise<{ title: string; body: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/marketing/${slug}`, { cache: 'no-store' });
    return await res.json();
  } catch {
    return { title: '', body: '' };
  }
}

// ערכות נושא — מחרוזות class מלאות (לא מורכבות דינמית) כדי ש-Tailwind ייצר אותן.
const THEMES: Record<string, { hero: string; tagline: string; chip: string; art: 'heart' | 'lora' | 'battery' }> = {
  join: { hero: 'from-rose-500 via-red-500 to-orange-500', tagline: 'כל שנייה קובעת — הצטרפו לרשת שמצילה חיים בשטח', chip: 'bg-rose-100 text-rose-700', art: 'heart' },
  buy: { hero: 'from-sky-500 via-cyan-500 to-blue-600', tagline: 'רדיו לטווח ארוך בתדר חופשי 433MHz — בלי אינטרנט, בלי מנוי', chip: 'bg-sky-100 text-sky-700', art: 'lora' },
  maintain: { hero: 'from-emerald-500 via-green-500 to-teal-600', tagline: 'הרשת מנטרת את עצמה — סוללה, מיקום ותקינות בזמן אמת', chip: 'bg-emerald-100 text-emerald-700', art: 'battery' },
};
const FALLBACK = { hero: 'from-slate-600 via-slate-700 to-slate-800', tagline: '', chip: 'bg-slate-100 text-slate-700', art: 'heart' as const };

const BUY_LINKS = [
  { name: 'LILYGO T-Beam', note: 'GPS מובנה · 433MHz', url: 'https://www.lilygo.cc/products/t-beam-v1-1-esp32-lora' },
  { name: 'Heltec WiFi LoRa 32', note: 'קומפקטי · 433MHz', url: 'https://heltec.org/project/wifi-lora-32-v3/' },
  { name: 'RAKwireless WisBlock', note: 'ערכת Meshtastic · 433MHz', url: 'https://store.rakwireless.com/products/wisblock-meshtastic-starter-kit' },
];

export default async function MarketingPage({ params }: { params: { slug: string } }) {
  const page = await getPage(params.slug);
  const theme = THEMES[params.slug] ?? FALLBACK;

  return (
    <div className="space-y-6">
      {/* ===== Hero צבעוני עם איור ===== */}
      <section className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${theme.hero} text-white shadow-lg`}>
        <div className="absolute inset-0 opacity-20"><Pattern /></div>
        <div className="relative p-8 md:p-10 flex items-center gap-6">
          <div className="flex-1">
            <span className={`inline-block ${theme.chip} text-xs font-bold px-3 py-1 rounded-full mb-3`}>איפה דפי בתנועה</span>
            <h1 className="text-3xl md:text-4xl font-extrabold leading-tight">{page.title || 'דף שיווק'}</h1>
            {theme.tagline && <p className="mt-3 text-white/90 text-lg">{theme.tagline}</p>}
          </div>
          <div className="hidden sm:block w-40 md:w-52 shrink-0"><Art kind={theme.art} /></div>
        </div>
      </section>

      {/* ===== גוף התוכן (מ-CMS) ===== */}
      <section className="bg-white rounded-2xl p-6 md:p-8 shadow-sm">
        <div className="text-slate-700 leading-relaxed whitespace-pre-line text-[15px]">
          {page.body || 'התוכן טרם הוגדר. אדמין יכול לערוך דף זה בלוח הבקרה.'}
        </div>
      </section>

      {/* ===== סקשן ייחודי לפי נושא ===== */}
      {params.slug === 'join' && <SurvivalCurve />}
      {params.slug === 'buy' && <BuyCards />}
      {params.slug === 'maintain' && <MaintainCards />}

      {/* ===== CTA ===== */}
      <section className="bg-white rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-lg">מוכנים להצטרף?</h3>
          <p className="text-slate-500 text-sm">הרשמה מהירה, ללא סיסמה — פרטי קשר בלבד.</p>
        </div>
        <div className="flex gap-3">
          <Link href="/register" className="bg-emergency text-white px-5 py-2.5 rounded-lg font-semibold hover:opacity-90">להרשמה →</Link>
          <Link href="/" className="border border-slate-300 text-slate-600 px-5 py-2.5 rounded-lg hover:bg-slate-50">דף הבית</Link>
        </div>
      </section>
    </div>
  );
}

// ---------- עקומת ההישרדות (דף join) ----------
function SurvivalCurve() {
  const segs = [
    { flex: 4, cls: 'bg-green-500', t: '0–4 דק׳', s: 'עד 70% הישרדות — "חלון הזהב"' },
    { flex: 6, cls: 'bg-amber-500', t: '4–10 דק׳', s: 'ירידה של 7–10% בכל דקה' },
    { flex: 4, cls: 'bg-red-600', t: '10+ דק׳', s: 'סיכויים נמוכים ללא החייאה' },
  ];
  return (
    <section className="bg-white rounded-2xl p-6 md:p-8 shadow-sm">
      <h2 className="text-xl font-bold mb-1">למה זמן זה חיים</h2>
      <p className="text-slate-500 text-sm mb-4">סיכויי ההישרדות מדום לב כתלות בזמן עד לדפיברילציה</p>
      <div className="flex rounded-xl overflow-hidden shadow-inner">
        {segs.map((s) => (
          <div key={s.t} className={`${s.cls} text-white p-3`} style={{ flex: s.flex }}>
            <div className="font-extrabold">{s.t}</div>
            <div className="text-xs text-white/90 mt-0.5">{s.s}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- כרטיסי רכישה (דף buy) ----------
function BuyCards() {
  return (
    <section className="bg-white rounded-2xl p-6 md:p-8 shadow-sm">
      <h2 className="text-xl font-bold mb-4">איפה קונים מכשיר LoRa (433MHz)</h2>
      <div className="grid sm:grid-cols-3 gap-4">
        {BUY_LINKS.map((b) => (
          <a key={b.url} href={b.url} target="_blank" rel="noopener noreferrer"
            className="group border rounded-xl p-4 hover:border-sky-400 hover:shadow-md transition bg-gradient-to-b from-white to-sky-50">
            <div className="w-12 h-12 mb-3"><Art kind="lora" /></div>
            <div className="font-bold group-hover:text-sky-600">{b.name}</div>
            <div className="text-xs text-slate-500 mt-1">{b.note}</div>
            <div className="text-sky-600 text-sm mt-3 font-semibold">לרכישה →</div>
          </a>
        ))}
      </div>
      <p className="text-xs text-slate-500 mt-4">💡 הקפידו על דגם בתדר <b>433MHz</b> — התדר החופשי המורשה בישראל (ללא דמי מנוי).</p>
    </section>
  );
}

// ---------- כרטיסי אחזקה (דף maintain) ----------
function MaintainCards() {
  const items = [
    { e: '📡', t: 'ציוץ יומי', s: 'מיקום ומצב סוללה מתעדכנים אוטומטית ב-LoRa' },
    { e: '🔋', t: 'התראת סוללה', s: 'התראה אוטומטית מתחת ל-20%' },
    { e: '🕒', t: 'סימון ותק', s: 'מכשיר שלא שידר מסומן כ"לא ודאי"' },
  ];
  return (
    <section className="bg-white rounded-2xl p-6 md:p-8 shadow-sm">
      <h2 className="text-xl font-bold mb-4">איך הרשת שומרת על עצמה</h2>
      <div className="grid sm:grid-cols-3 gap-4">
        {items.map((i) => (
          <div key={i.t} className="border rounded-xl p-4 bg-gradient-to-b from-white to-emerald-50">
            <div className="text-3xl mb-2">{i.e}</div>
            <div className="font-bold">{i.t}</div>
            <div className="text-xs text-slate-500 mt-1">{i.s}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- איורי SVG ----------
function Art({ kind }: { kind: 'heart' | 'lora' | 'battery' }) {
  if (kind === 'lora') {
    return (
      <svg viewBox="0 0 120 120" className="w-full h-auto" aria-hidden>
        {[38, 30, 22].map((r, i) => (
          <path key={r} d={`M ${60 - r} 62 A ${r} ${r} 0 0 1 ${60 + r} 62`} fill="none" stroke="currentColor" strokeWidth="4" opacity={0.4 + i * 0.2} />
        ))}
        <rect x="46" y="62" width="28" height="34" rx="4" fill="currentColor" />
        <rect x="58" y="50" width="4" height="14" fill="currentColor" />
        <text x="60" y="84" textAnchor="middle" fontSize="9" fill="#fff" fontWeight="bold">433</text>
      </svg>
    );
  }
  if (kind === 'battery') {
    return (
      <svg viewBox="0 0 120 120" className="w-full h-auto" aria-hidden>
        <rect x="24" y="42" width="64" height="36" rx="6" fill="none" stroke="currentColor" strokeWidth="5" />
        <rect x="88" y="52" width="8" height="16" rx="2" fill="currentColor" />
        <rect x="30" y="48" width="34" height="24" rx="3" fill="currentColor" />
        <path d="M60 34 l-10 18 h8 l-4 16 18-22 h-9 z" fill="#fff" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  // heart + pulse
  return (
    <svg viewBox="0 0 120 120" className="w-full h-auto" aria-hidden>
      <path d="M60 96 C20 66 30 34 52 40 C58 42 60 48 60 48 C60 48 62 42 68 40 C90 34 100 66 60 96 Z" fill="currentColor" />
      <path d="M28 62 h16 l6 -12 l8 24 l6 -12 h22" fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

// רקע דקורטיבי עדין ל-hero
function Pattern() {
  return (
    <svg width="100%" height="100%" aria-hidden>
      <defs>
        <pattern id="dots" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="2" fill="#fff" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#dots)" />
    </svg>
  );
}

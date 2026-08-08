// איור SVG: מסך הניטור של הצי — מי שידר מתי, מצב סוללה, ומה קורה כשמכשיר נחלש.
// inline לגמרי (בלי תמונות חיצוניות) כדי שייטען מיד ויעבוד גם אופליין.
type Row = { name: string; when: string; pct: number; state: 'ok' | 'low' | 'stale' };

const ROWS: Row[] = [
  { name: 'שירה · אופניים', when: 'שידר לפני 3 דקות', pct: 92, state: 'ok' },
  { name: 'יוסי · תיק טיולים', when: 'שידר לפני 11 דקות', pct: 64, state: 'ok' },
  { name: 'דנה · רכב שטח', when: 'שידרה לפני שעה', pct: 14, state: 'low' },
  { name: 'עמית · מסלול הרים', when: 'לא שידר 26 שעות', pct: 48, state: 'stale' },
];

const COLORS = { ok: '#22c55e', low: '#dc2626', stale: '#f59e0b' };

export default function FleetHealthScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 720 340" className={`w-full h-auto ${className}`} role="img"
      aria-label="איור: מסך ניטור הצי — מצב סוללה וזמן שידור אחרון לכל מכשיר, עם התראת תחזוקה">
      <defs>
        <linearGradient id="fh-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f0fdf4" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="720" height="340" rx="24" fill="url(#fh-bg)" />

      {/* חלון הניטור */}
      <rect x="36" y="34" width="420" height="272" rx="16" fill="#ffffff" stroke="#d1fae5" strokeWidth="2" />
      <rect x="36" y="34" width="420" height="40" rx="16" fill="#065f46" />
      <rect x="36" y="60" width="420" height="14" fill="#065f46" />
      {/* ב-SVG עם direction:rtl העוגן "start" הוא הקצה הימני — הטקסט נפרש שמאלה */}
      <text x="430" y="60" textAnchor="start" fontSize="14" fontWeight="bold" fill="#ffffff" style={{ direction: 'rtl' }}>ניטור צי — זמן אמת</text>
      <circle cx="62" cy="54" r="5" fill="#34d399">
        <animate attributeName="opacity" values="1;0.2;1" dur="1.8s" repeatCount="indefinite" />
      </circle>

      {ROWS.map((r, i) => row(r, 92 + i * 52))}

      {/* התראת התחזוקה שנשלחת אוטומטית */}
      <g>
        <path d="M456 196 L520 196" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="5 4" />
        <rect x="520" y="120" width="168" height="118" rx="14" fill="#ffffff" stroke="#fecaca" strokeWidth="2" />
        <path d="M520 134 a14 14 0 0 1 14-14 h140 a14 14 0 0 1 14 14 v16 h-168 z" fill="#dc2626" />
        <text x="604" y="143" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#ffffff" style={{ direction: 'rtl' }}>🔋 התראת תחזוקה</text>
        <text x="672" y="176" textAnchor="start" fontSize="12" fontWeight="bold" fill="#0f172a" style={{ direction: 'rtl' }}>הסוללה של דנה — 14%</text>
        <text x="672" y="196" textAnchor="start" fontSize="10.5" fill="#64748b" style={{ direction: 'rtl' }}>נשלחה הודעה לבעלת המכשיר</text>
        <rect x="536" y="206" width="136" height="22" rx="6" fill="#fef2f2" />
        <text x="604" y="221" textAnchor="middle" fontSize="10" fill="#b91c1c" style={{ direction: 'rtl' }}>להטעין ב-24 השעות הקרובות</text>
      </g>
    </svg>
  );

  // שורת מכשיר: שם, זמן שידור אחרון, ומד סוללה צבעוני.
  function row(r: Row, y: number) {
    const color = COLORS[r.state];
    return (
      <g key={r.name}>
        <rect x="52" y={y} width="388" height="42" rx="10" fill="#f8fafc" />
        <circle cx="424" cy={y + 21} r="6" fill={color} />
        <text x="408" y={y + 18} textAnchor="start" fontSize="12.5" fontWeight="bold" fill="#0f172a" style={{ direction: 'rtl' }}>{r.name}</text>
        <text x="408" y={y + 34} textAnchor="start" fontSize="10" fill="#94a3b8" style={{ direction: 'rtl' }}>{r.when}</text>
        {/* מד סוללה — מתמלא מימין לשמאל, והאחוז משמאלו כדי שלא ייבלע בתוך המילוי */}
        <rect x="104" y={y + 15} width="136" height="12" rx="6" fill="#e2e8f0" />
        <rect x={240 - (136 * r.pct) / 100} y={y + 15} width={(136 * r.pct) / 100} height="12" rx="6" fill={color} />
        <text x="96" y={y + 25} textAnchor="end" fontSize="11" fontWeight="bold" fill={color} style={{ direction: 'ltr' }}>{r.pct}%</text>
      </g>
    );
  }
}

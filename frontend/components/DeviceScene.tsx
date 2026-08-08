// איור SVG: "מה בעצם מקבלים" — לוח LoRa עם אנטנת 433MHz, GPS, סוללה ומארז, עם הסברים.
// inline לגמרי (בלי תמונות חיצוניות) כדי שייטען מיד ויעבוד גם אופליין.
// פריסה RTL: המכשיר בצד ימין, ההסברים משמאלו ומיושרים לימין לכיוונו.
export default function DeviceScene({ className = '' }: { className?: string }) {
  const DX = 268; // הזחת המכשיר ימינה, כדי לפנות מקום להסברים

  return (
    <svg viewBox="0 0 720 340" className={`w-full h-auto ${className}`} role="img"
      aria-label="איור: מכשיר LoRa עם אנטנת 433 מגה-הרץ, מקלט GPS, סוללה ומארז">
      <defs>
        <linearGradient id="ds-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f0f9ff" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="720" height="340" rx="24" fill="url(#ds-bg)" />

      <g transform={`translate(${DX}, 0)`}>
        {/* גלי שידור מהאנטנה */}
        {[34, 58, 82].map((r, i) => (
          <path key={r} d={`M ${168 - r} 74 A ${r} ${r} 0 0 1 ${168 + r} 74`} fill="none"
            stroke="#0ea5e9" strokeWidth="3" strokeLinecap="round" opacity="0.5">
            <animate attributeName="opacity" values="0.15;0.9;0.15" dur="2.2s" begin={`${i * 0.35}s`} repeatCount="indefinite" />
          </path>
        ))}

        {/* אנטנה */}
        <rect x="162" y="74" width="12" height="52" rx="6" fill="#334155" />
        <circle cx="168" cy="70" r="7" fill="#0ea5e9" />

        {/* מארז + לוח */}
        <rect x="100" y="126" width="252" height="150" rx="16" fill="#0f172a" />
        <rect x="112" y="138" width="228" height="126" rx="10" fill="#166534" />
        <g fill="#14532d">
          {[150, 174, 198, 222].map((y) => <rect key={y} x="124" y={y} width="150" height="4" rx="2" />)}
        </g>

        {/* צ'יפ ראשי */}
        <rect x="140" y="162" width="76" height="60" rx="6" fill="#1e293b" />
        <text x="178" y="197" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#7dd3fc">LoRa</text>
        <g stroke="#94a3b8" strokeWidth="3" strokeLinecap="round">
          {[172, 186, 200, 214].map((y) => <path key={y} d={`M132 ${y} h8 M216 ${y} h8`} />)}
        </g>

        {/* מקלט GPS */}
        <rect x="236" y="150" width="52" height="40" rx="5" fill="#1e293b" />
        <text x="262" y="175" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#86efac">GPS</text>

        {/* סוללה */}
        <rect x="236" y="204" width="66" height="30" rx="5" fill="#0f172a" stroke="#475569" strokeWidth="2" />
        <rect x="242" y="210" width="42" height="18" rx="3" fill="#22c55e" />
        <rect x="302" y="212" width="6" height="14" rx="2" fill="#475569" />

        {/* נורית חיווי — "המכשיר חי ומשדר" */}
        <circle cx="126" cy="252" r="6" fill="#22c55e">
          <animate attributeName="opacity" values="1;0.2;1" dur="1.6s" repeatCount="indefinite" />
        </circle>
      </g>

      {/* ===== הסברים משמאל, מיושרים לימין ===== */}
      {callout(70, 'אנטנת 433MHz', 'תדר חופשי — בלי סים ובלי מנוי', 168 + DX, 100)}
      {callout(142, 'מקלט GPS', 'מיקום מדויק גם ללא קליטה סלולרית', 236 + DX, 168)}
      {callout(214, 'סוללה לימים', 'שידור קצר ביום — צריכה זניחה', 236 + DX, 220)}
      {callout(286, 'מארז עמיד', 'נצמד לתיק, לאופניים או לדפיברילטור', 100 + DX, 262)}
    </svg>
  );

  // שורת הסבר + קו מקווקו לרכיב המתאים על הלוח.
  // direction:rtl עם textAnchor="start" → הטקסט מתחיל מימין ונפרש שמאלה (יישור לימין).
  function callout(y: number, title: string, sub: string, toX: number, toY: number) {
    return (
      <g key={title}>
        <path d={`M ${toX} ${toY} L 308 ${y}`} stroke="#cbd5e1" strokeWidth="2" strokeDasharray="4 4" fill="none" />
        <circle cx={toX} cy={toY} r="4" fill="#0ea5e9" />
        <circle cx="308" cy={y} r="5" fill="#0ea5e9" />
        <text x="290" y={y + 4} textAnchor="start" fontSize="16" fontWeight="bold" fill="#0f172a" style={{ direction: 'rtl' }}>{title}</text>
        <text x="290" y={y + 24} textAnchor="start" fontSize="12" fill="#64748b" style={{ direction: 'rtl' }}>{sub}</text>
      </g>
    );
  }
}

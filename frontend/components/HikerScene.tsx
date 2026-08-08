// איור SVG: המסלול הרב-יומי של המטייל — צ'ק-אין, הערכת מיקום כשאין GPS, וכפתור SOS.
// inline לגמרי (בלי תמונות חיצוניות) כדי שייטען מיד ויעבוד גם אופליין.
export default function HikerScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 720 380" className={`w-full h-auto ${className}`} role="img"
      aria-label="איור: מסלול טיול רב-יומי עם נקודות צ'ק-אין, הילת מיקום מוערך, ומטייל שלוחץ SOS">
      <defs>
        <linearGradient id="hs-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f0fdf4" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
      </defs>

      <rect x="0" y="0" width="720" height="380" rx="24" fill="url(#hs-bg)" />

      {/* רכסי הרים ברקע */}
      <path d="M0 250 L120 140 L210 236 L300 120 L430 250 Z" fill="#d1fae5" />
      <path d="M330 250 L470 132 L560 214 L640 150 L720 250 Z" fill="#bbf7d0" />
      <path d="M0 250 h720 v130 h-720 z" fill="#ecfdf5" />

      {/* ===== המסלול הרב-יומי — מימין (יציאה) לשמאל (סיום) ===== */}
      <path d="M660 300 C 580 250, 540 320, 460 280 S 330 210, 250 250 S 130 210, 70 250"
        fill="none" stroke="#a16207" strokeWidth="5" strokeLinecap="round" strokeDasharray="12 9" opacity="0.55" />

      {/* נקודות היום — צ'ק-אין שהמטייל שולח בסוף כל יום */}
      {day(660, 300, 'יציאה', 'ראשון 06:30', '#059669')}
      {day(460, 280, 'יום 2', 'צ׳ק-אין 18:10', '#059669')}
      {day(70, 250, 'סיום', 'מתוכנן ג׳', '#94a3b8')}

      {/* ===== מיקום מוערך (dead-reckoning) — איפה הוא אמור להיות עכשיו ===== */}
      <circle cx="286" cy="238" r="62" fill="#dc2626" opacity="0.10">
        <animate attributeName="r" values="52;68;52" dur="3s" repeatCount="indefinite" />
      </circle>
      <circle cx="286" cy="238" r="40" fill="#dc2626" opacity="0.12" />
      <text x="286" y="330" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#b91c1c" style={{ direction: 'rtl' }}>
        מיקום מוערך מהמסלול
      </text>
      <text x="286" y="348" textAnchor="middle" fontSize="10.5" fill="#94a3b8" style={{ direction: 'rtl' }}>
        אין GPS · חושב לפי הזמן שחלף
      </text>

      {/* ===== המטייל ===== */}
      <g transform="translate(268, 168)">
        {/* מקל הליכה */}
        <path d="M-16 8 L-22 66" stroke="#92400e" strokeWidth="4" strokeLinecap="round" />
        {/* רגליים */}
        <path d="M14 52 L6 70 M22 52 L30 70" stroke="#334155" strokeWidth="8" strokeLinecap="round" />
        {/* תרמיל גב עם רצועות */}
        <rect x="26" y="14" width="24" height="32" rx="8" fill="#059669" />
        <path d="M30 24 h16 M30 34 h16" stroke="#047857" strokeWidth="3" strokeLinecap="round" />
        <path d="M28 44 h20" stroke="#065f46" strokeWidth="3" strokeLinecap="round" />
        {/* גוף */}
        <path d="M4 16 q14 -8 28 0 l6 38 h-40 z" fill="#f59e0b" />
        {/* זרוע שאוחזת בטלפון */}
        <path d="M8 24 L-12 12" stroke="#f59e0b" strokeWidth="9" strokeLinecap="round" />
        <circle cx="-15" cy="10" r="6" fill="#f4c9a6" />
        {/* ראש + כובע רחב שוליים */}
        <circle cx="18" cy="0" r="14" fill="#f4c9a6" />
        <path d="M-2 -4 a20 14 0 0 1 40 0 z" fill="#a16207" />
        <path d="M-8 -3 h52" stroke="#a16207" strokeWidth="4" strokeLinecap="round" />
      </g>

      {/* ===== כפתור ה-SOS שנשלח מהטלפון ===== */}
      <g>
        {[26, 38, 50].map((r, i) => (
          <circle key={r} cx="204" cy="128" r={r} fill="none" stroke="#dc2626" strokeWidth="3" opacity="0.45">
            <animate attributeName="opacity" values="0.1;0.8;0.1" dur="2s" begin={`${i * 0.3}s`} repeatCount="indefinite" />
          </circle>
        ))}
        <circle cx="204" cy="128" r="24" fill="#dc2626" />
        <text x="204" y="133" textAnchor="middle" fontSize="13" fontWeight="bold" fill="#ffffff">SOS</text>
      </g>

      {/* ===== מה קורה בצד השני — המערכת שולחת מתנדב ===== */}
      <g>
        <path d="M540 118 L256 122" stroke="#0ea5e9" strokeWidth="2.5" strokeDasharray="6 5" fill="none" />
        <rect x="540" y="74" width="150" height="76" rx="14" fill="#ffffff" stroke="#bae6fd" strokeWidth="2" />
        <path d="M540 88 a14 14 0 0 1 14-14 h122 a14 14 0 0 1 14 14 v12 h-150 z" fill="#0ea5e9" />
        <text x="615" y="92" textAnchor="middle" fontSize="11.5" fontWeight="bold" fill="#ffffff" style={{ direction: 'rtl' }}>המוקד קיבל את הקריאה</text>
        <text x="676" y="119" textAnchor="start" fontSize="11" fontWeight="bold" fill="#0f172a" style={{ direction: 'rtl' }}>מתנדב נשלח למיקום</text>
        <text x="676" y="136" textAnchor="start" fontSize="9.5" fill="#64748b" style={{ direction: 'rtl' }}>עם דפיברילטור · 9 דקות</text>
      </g>
    </svg>
  );

  // נקודת ציון על המסלול + תווית מתחתיה.
  function day(x: number, y: number, title: string, sub: string, color: string) {
    return (
      <g key={title}>
        <circle cx={x} cy={y} r="9" fill="#ffffff" stroke={color} strokeWidth="4" />
        <text x={x} y={y + 26} textAnchor="middle" fontSize="12" fontWeight="bold" fill="#065f46" style={{ direction: 'rtl' }}>{title}</text>
        <text x={x} y={y + 41} textAnchor="middle" fontSize="10" fill="#94a3b8" style={{ direction: 'rtl' }}>{sub}</text>
      </g>
    );
  }
}

// איור SVG: רוכב מקבל קריאת מצוקה על הטלפון — "ככה זה נראה כשקוראים לך".
// כולו inline (בלי תמונות חיצוניות) כדי שייטען מיד, יעבוד אופליין ויתאים לצבעי המותג.
export default function AlertScene({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 600 380" className={`w-full h-auto ${className}`} role="img"
      aria-label="איור: מתנדב מקבל על הטלפון קריאה להצלת חיים עם מרחק, מפה וכפתור אני בדרך">
      <defs>
        <linearGradient id="as-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f0f9ff" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
        <clipPath id="as-screen">
          <rect x="206" y="76" width="130" height="238" rx="12" />
        </clipPath>
      </defs>

      <rect x="0" y="0" width="600" height="380" rx="24" fill="url(#as-sky)" />

      {/* גבעות רקע — רומזות שהאירוע קורה בשטח פתוח, לא בעיר */}
      <path d="M0 296 Q120 248 250 290 T600 288 L600 380 L0 380 Z" fill="#e0f2fe" />
      <path d="M0 332 Q160 300 330 328 T600 332 L600 380 L0 380 Z" fill="#bae6fd" opacity="0.75" />

      {/* ===== עמדת LoRa משדרת (משמאל) ===== */}
      <g stroke="#0ea5e9" fill="none" strokeWidth="3" strokeLinecap="round">
        <path d="M62 236 L82 160 L102 236" />
        <path d="M70 208 L94 208" />
      </g>
      <circle cx="82" cy="150" r="6" fill="#0ea5e9" />
      <text x="82" y="256" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#0284c7">LoRa 433MHz</text>

      {/* גלי רדיו שנעים לעבר הטלפון */}
      {[44, 72, 100].map((r, i) => (
        <path key={r} d={`M ${82 + r * 0.72} ${150 - r * 0.7} A ${r} ${r} 0 0 1 ${82 + r} ${150 + r * 0.1}`}
          fill="none" stroke="#0ea5e9" strokeWidth="3" strokeLinecap="round" opacity="0.5">
          <animate attributeName="opacity" values="0.15;0.9;0.15" dur="2.1s" begin={`${i * 0.35}s`} repeatCount="indefinite" />
        </path>
      ))}

      {/* ===== הטלפון ===== */}
      <g>
        {/* רטט — קווים קצרים משני צדי המכשיר */}
        <g stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" opacity="0.9">
          <path d="M182 120 L170 112" /><path d="M180 148 L166 146" />
          <path d="M360 120 L372 112" /><path d="M362 148 L376 146" />
          <animate attributeName="opacity" values="0.15;1;0.15" dur="1.1s" repeatCount="indefinite" />
        </g>

        <rect x="196" y="64" width="150" height="262" rx="22" fill="#0f172a" />
        <rect x="206" y="76" width="130" height="238" rx="12" fill="#f8fafc" />
        <g clipPath="url(#as-screen)">
          <rect x="252" y="82" width="38" height="6" rx="3" fill="#334155" />

          {/* כרטיס ההתראה */}
          <rect x="214" y="104" width="114" height="102" rx="10" fill="#ffffff" stroke="#fecaca" strokeWidth="2" />
          <path d="M214 114 a10 10 0 0 1 10-10 h94 a10 10 0 0 1 10 10 v14 h-114 z" fill="#dc2626" />
          <text x="271" y="121" textAnchor="middle" fontSize="9.5" fontWeight="bold" fill="#ffffff" style={{ direction: 'rtl' }}>🚨 קריאה להצלת חיים</text>
          {/* ב-SVG עם direction:rtl העוגן "start" הוא הקצה הימני — כך הטקסט נפרש שמאלה ולא נחתך */}
          <text x="320" y="145" textAnchor="start" fontSize="9.5" fontWeight="bold" fill="#0f172a" style={{ direction: 'rtl' }}>צריך דפיברילטור עכשיו</text>
          <text x="320" y="160" textAnchor="start" fontSize="8.5" fill="#64748b" style={{ direction: 'rtl' }}>אתה הקרוב ביותר · 420 מטר</text>

          {/* מפה זעירה עם מסלול ההגעה */}
          <rect x="222" y="168" width="98" height="30" rx="6" fill="#e0f2fe" />
          <path d="M232 190 Q258 172 278 186 T310 176" fill="none" stroke="#dc2626" strokeWidth="2.5" strokeDasharray="4 3" strokeLinecap="round" />
          <circle cx="232" cy="190" r="4" fill="#0ea5e9" />
          <circle cx="310" cy="176" r="4.5" fill="#dc2626" />

          {/* כפתורי תגובה */}
          <rect x="222" y="218" width="98" height="30" rx="8" fill="#dc2626" />
          <text x="271" y="238" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#ffffff">אני בדרך!</text>
          <rect x="222" y="256" width="98" height="26" rx="8" fill="#f1f5f9" stroke="#cbd5e1" />
          <text x="271" y="273" textAnchor="middle" fontSize="10" fill="#64748b">לא זמין כרגע</text>
        </g>
      </g>

      {/* ===== המתנדב שמקבל את ההתראה ===== */}
      <g>
        {/* יד אוחזת בטלפון */}
        <path d="M440 196 L360 238" stroke="#0ea5e9" strokeWidth="24" strokeLinecap="round" fill="none" />
        <circle cx="356" cy="242" r="15" fill="#f4c9a6" />

        {/* גוף */}
        <path d="M436 178 Q478 160 520 178 L536 340 L420 340 Z" fill="#0ea5e9" />
        <path d="M462 168 h32 l-6 18 h-20 z" fill="#0284c7" />
        {/* תיק הדפיברילטור על הכתף */}
        <rect x="500" y="196" width="34" height="42" rx="8" fill="#dc2626" />
        <path d="M517 206 v22 M506 217 h22" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />

        {/* ראש + קסדה */}
        <rect x="466" y="140" width="26" height="24" fill="#f4c9a6" />
        <circle cx="479" cy="122" r="30" fill="#f4c9a6" />
        <path d="M447 120 a32 30 0 0 1 64 0 z" fill="#dc2626" />
        <path d="M466 96 v22 M479 93 v25 M492 96 v22" stroke="#fca5a5" strokeWidth="3" strokeLinecap="round" />
        <path d="M447 120 q32 16 64 0" fill="none" stroke="#b91c1c" strokeWidth="3" />
        {/* פנים — מבט מרוכז לעבר הטלפון */}
        <circle cx="461" cy="134" r="2.6" fill="#0f172a" />
        <circle cx="481" cy="134" r="2.6" fill="#0f172a" />
        <path d="M455 128 q6 -4 12 -1 M475 127 q6 -3 12 1" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M462 148 q10 6 20 -1" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
      </g>

      {/* דופק — הסמל שמסביר בשביל מה כל זה */}
      <g transform="translate(60, 300)">
        <path d="M0 12 h18 l7 -14 l10 28 l7 -14 h20" fill="none" stroke="#dc2626" strokeWidth="3.5"
          strokeLinejoin="round" strokeLinecap="round" />
      </g>
    </svg>
  );
}

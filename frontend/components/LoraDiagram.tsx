// תרשים SVG שמסביר את שני מסלולי קריאת המצוקה: דרך LoRa/Meshtastic ודרך SMS.
// כולו inline (בלי תמונות חיצוניות) כדי שיעבוד גם אופליין ויתאים לצבעי המותג.
export default function LoraDiagram() {
  return (
    <svg viewBox="0 0 820 380" className="w-full h-auto" role="img" aria-label="תרשים מסלולי קריאת מצוקה">
      <defs>
        <marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
          <path d="M0,0 L8,3 L0,6 Z" fill="#64748b" />
        </marker>
      </defs>

      {/* ===== מסלול 1: LoRa + Meshtastic + GPS ===== */}
      {/* ב-SVG עם direction:rtl (יורש מה-<html>) העוגן "start" הוא הקצה הימני — אחרת הטקסט נפרש ימינה ונחתך */}
      <text x="810" y="30" textAnchor="start" fontSize="16" fontWeight="bold" fill="#0ea5e9" style={{ direction: 'rtl' }}>
        מסלול א׳ — LoRa / Meshtastic (ללא קליטה סלולרית)
      </text>

      {box(600, 50, 'רוכב עם דפיברילטור', '+ מכשיר LoRa · GPS', '#e0f2fe')}
      {arrow(600, 85, 470, 85)}
      {label(535, 72, 'רדיו 433MHz')}
      {box(340, 50, 'רשת Mesh', 'ממסרים מעבירים הלאה', '#e0f2fe')}
      {arrow(340, 85, 210, 85)}
      {box(80, 50, 'Gateway / אמבולנס', 'גשר LoRa ← אינטרנט', '#dbeafe')}
      {/* מ-Gateway יורדים לשרת */}
      {arrowV(140, 120, 140, 250)}

      {/* ===== מסלול 2: SMS ===== */}
      <text x="810" y="180" textAnchor="start" fontSize="16" fontWeight="bold" fill="#dc2626" style={{ direction: 'rtl' }}>
        מסלול ב׳ — SMS (כשיש קליטה סלולרית)
      </text>
      {box(600, 200, 'טלפון של עובר אורח', 'שולח מיקום + טלפון', '#fee2e2')}
      {arrow(600, 235, 210, 235)}
      {label(410, 222, 'SMS סלולרי')}
      {arrowV(200, 270, 200, 280)}

      {/* ===== השרת המרכזי ===== */}
      {box(60, 270, '🖥️ שרת המערכת', 'Geo-fencing + התראה היברידית', '#f1f5f9', 320)}
    </svg>
  );

  // עזרי ציור פנימיים (פונקציות שמחזירות אלמנטי SVG).
  function box(x: number, y: number, title: string, sub: string, fill: string, w = 160) {
    return (
      <g>
        <rect x={x} y={y} width={w} height={64} rx={10} fill={fill} stroke="#94a3b8" />
        <text x={x + w / 2} y={y + 26} textAnchor="middle" fontSize="14" fontWeight="bold" fill="#0f172a">{title}</text>
        <text x={x + w / 2} y={y + 46} textAnchor="middle" fontSize="11" fill="#475569">{sub}</text>
      </g>
    );
  }
  function arrow(x1: number, y1: number, x2: number, y2: number) {
    return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#64748b" strokeWidth={2} markerEnd="url(#arrow)" />;
  }
  function arrowV(x1: number, y1: number, x2: number, y2: number) {
    return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#64748b" strokeWidth={2} markerEnd="url(#arrow)" />;
  }
  function label(x: number, y: number, t: string) {
    return <text x={x} y={y} textAnchor="middle" fontSize="11" fill="#64748b">{t}</text>;
  }
}

// דף שיווק ציבורי מעוצב — עוטף תוכן CMS (נערך ע"י האדמין) בעיצוב עשיר לפי נושא.
// כל האיורים הם SVG inline (ללא תמונות חיצוניות) — נטען מיד, עובד אופליין, ומתאים לצבעי המותג.
import Link from 'next/link';
import AlertScene from '@/components/AlertScene';
import DeviceScene from '@/components/DeviceScene';
import FleetHealthScene from '@/components/FleetHealthScene';
import HikerScene from '@/components/HikerScene';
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

type Theme = {
  hero: string;
  chip: string;
  kicker: string;
  headline: string; // כותרת ברירת מחדל — כשה-CMS ריק לא מציגים "דף שיווק" אלא מסר אמיתי
  slogan: string;
  art: 'heart' | 'lora' | 'battery' | 'trail';
  stats: { v: string; l: string }[];
  // צבעי ההדגשה של גוף הטקסט — פס הפתיחה, כרטיס המסר האחרון, והמילים המודגשות
  accent: { bar: string; quote: string; quoteText: string; mark: string; strong: string };
  body: string; // תוכן ברירת מחדל, עד שהאדמין עורך. *כוכביות* מסמנות הדגשה.
  // ברירת המחדל היא הרשמה למאגר המתנדבים; דף המטייל מפנה לאפליקציית המטייל במקום
  primary?: { href: string; label: string };
  cta?: { title: string; sub: string; href: string; label: string };
};

// ערכות נושא — מחרוזות class מלאות (לא מורכבות דינמית) כדי ש-Tailwind ייצר אותן.
const THEMES: Record<string, Theme> = {
  join: {
    hero: 'from-rose-600 via-red-500 to-orange-500',
    chip: 'bg-white/20 text-white',
    kicker: 'קול קורא',
    headline: 'כשהלב עוצר, המרחק הוא הכול',
    slogan: 'הדפיברילטור שיציל אותך לא תלוי על קיר בקניון — הוא רוכב, מטייל, ונע איתך בשטח.',
    art: 'heart',
    stats: [
      { v: '7%–10%', l: 'ירידה בסיכויי ההישרדות בכל דקה שעוברת' },
      { v: '3–5 דק׳', l: 'החלון שבו דפיברילציה עדיין מצילה חיים' },
      { v: 'חינם', l: 'עלות ההצטרפות לרשת המתנדבים' },
    ],
    accent: { bar: 'border-rose-500', quote: 'bg-rose-50 border-rose-200', quoteText: 'text-rose-900', mark: 'text-rose-200', strong: 'text-rose-600' },
    body:
      'דום לב בשטח פתוח הוא *מרוץ נגד הזמן*. כל דקה שעוברת בלי דפיברילציה מורידה את סיכויי ההישרדות ב-7%–10%, ואמבולנס במסלול אופניים או בשביל טיול מגיע לרוב הרבה אחרי החלון הזה.\n\n' +
      'הדפיברילטורים הנייחים תלויים בקניונים ובבנייני משרדים — אבל דום הלב לא מחכה שנגיע לשם. הוא קורה בשביל, בעלייה, בקילומטר השישי של הריצה. *בדיוק במקומות שבהם אין מכשיר*, ולעיתים גם אין קליטה.\n\n' +
      'לכן אנחנו בונים רשת אחרת: קהילה של רוכבים, מטיילים ומדריכים שנושאים דפיברילטור נייד, ולצידו מכשיר LoRa קטן שמשדר את מיקומם ברדיו — בלי אינטרנט, בלי סלולר, בלי מנוי. כשמגיעה קריאת מצוקה, המערכת מאתרת את הנושא *הקרוב ביותר*, מצלצלת אצלו בקול גם במצב "נא לא להפריע", ומנווטת אותו לזירה.\n\n' +
      'אתם לא צריכים להיות פרמדיקים. אתם צריכים רק להיות שם.',
  },
  buy: {
    hero: 'from-sky-600 via-cyan-500 to-blue-600',
    chip: 'bg-white/20 text-white',
    kicker: 'הציוד',
    headline: 'מכשיר אחד בתיק. חוליה אחת ברשת.',
    slogan: 'כ-50$, בגודל של קופסת גפרורים, בלי דמי מנוי — כך נראית תחנת ממסר שמצילה חיים.',
    art: 'lora',
    stats: [
      { v: '433MHz', l: 'תדר חופשי ומורשה בישראל' },
      { v: 'קילומטרים', l: 'טווח שידור בשטח פתוח, בלי אנטנת סלולר' },
      { v: 'בלי מנוי', l: 'בלי כרטיס סים ובלי חבילת גלישה חודשית' },
    ],
    accent: { bar: 'border-sky-500', quote: 'bg-sky-50 border-sky-200', quoteText: 'text-sky-900', mark: 'text-sky-200', strong: 'text-sky-600' },
    body:
      'רשת LoRa *לא שייכת לאף חברת תקשורת*. היא נבנית ממכשירים קטנים שאנשים כמוכם מפעילים — וכל מכשיר כזה הוא גם משדר וגם ממסר לאחרים.\n\n' +
      'המשמעות פשוטה: ככל שיותר אנשים נושאים מכשיר, כך מרחיבים יחד את השטח שבו אפשר לקרוא לעזרה. גם בוואדי, גם ביער, גם בשמורה שבה הטלפון מראה "אין שירות".\n\n' +
      'המכשיר לא דורש תחזוקה יומיומית: מצמידים אותו לתיק או לאופניים, מפעילים *פעם אחת*, והוא משדר "ציוץ" קצר עם מיקום ומצב סוללה. השאר קורה לבד.\n\n' +
      'חשוב: בחרו דגם בתדר 433MHz — התדר החופשי המורשה בישראל, ללא סים וללא דמי מנוי.',
  },
  // הדף היחיד שמדבר אל מי שעלול להזדקק לעזרה — המטייל עצמו, לא המתנדב שנקרא אליו.
  hiker: {
    hero: 'from-amber-600 via-orange-500 to-yellow-500',
    chip: 'bg-white/20 text-white',
    kicker: 'מטיילים',
    headline: 'מי יידע איפה אתם, כשלא תוכלו להגיד?',
    slogan: 'מסלול שמוגדר מראש, צ׳ק-אין יומי וכפתור SOS אחד — כדי שגם בלי קליטה, מישהו יידע לאן לרוץ.',
    art: 'trail',
    stats: [
      { v: 'מסלול רב-יומי', l: 'לא רק "איפה אני עכשיו" — גם לאן תכננתם להגיע' },
      { v: 'SOS', l: 'לחיצה אחת ששולחת קריאה עם המיקום שלכם' },
      { v: 'גם בלי GPS', l: 'המיקום מוערך מהמסלול ומהזמן שחלף מאז' },
    ],
    accent: { bar: 'border-amber-500', quote: 'bg-amber-50 border-amber-200', quoteText: 'text-amber-900', mark: 'text-amber-200', strong: 'text-amber-600' },
    body:
      'כמעט כל חילוץ בשטח מתחיל באותה שאלה: *איפה הם בכלל?* לפעמים אין תשובה — הטלפון מת, אין קליטה, או שמי שנפגע כבר לא יכול לענות.\n\n' +
      'לכן לפני שיוצאים, מסמנים על המפה את המסלול המתוכנן ואת שעת היציאה. מדי יום שולחים צ׳ק-אין קצר, והמערכת יודעת איפה הייתם לאחרונה ולאן הייתם אמורים להמשיך.\n\n' +
      'אם משהו משתבש — כפתור *SOS* אחד מספיק. גם אם אין רגע לפני GPS מדויק, המערכת מעריכה את מיקומכם לפי המסלול והזמן שחלף, מסמנת אזור חיפוש מצומצם, ומכוונת לשם את המתנדב הקרוב עם דפיברילטור.\n\n' +
      'טיול בטוח הוא לא טיול בלי סיכון. הוא טיול שבו יודעים איפה לחפש אתכם.',
    primary: { href: '/hiker', label: 'להגדרת מסלול הטיול →' },
    cta: {
      title: 'לפני שיוצאים למסלול — קחו דקה.',
      sub: 'הרשמה, סימון המסלול ושעת היציאה. בלי סיסמה, בלי אפליקציה להתקין.',
      href: '/hiker',
      label: 'לאפליקציית המטייל →',
    },
  },
  maintain: {
    hero: 'from-emerald-600 via-green-500 to-teal-600',
    chip: 'bg-white/20 text-white',
    kicker: 'אחזקה',
    headline: 'רשת שמצילה חיים חייבת להיות חיה בעצמה',
    slogan: 'דפיברילטור עם סוללה ריקה הוא רק תיק כבד. לכן הרשת בודקת את עצמה — כל יום, לבד.',
    art: 'battery',
    stats: [
      { v: '24/7', l: 'ניטור אוטומטי של כל המכשירים ברשת' },
      { v: '20%', l: 'הסף שבו נשלחת התראת טעינה לבעל המכשיר' },
      { v: 'ציוץ אחד ביום', l: 'זה כל מה שנדרש מכם — השאר אוטומטי' },
    ],
    accent: { bar: 'border-emerald-500', quote: 'bg-emerald-50 border-emerald-200', quoteText: 'text-emerald-900', mark: 'text-emerald-200', strong: 'text-emerald-600' },
    body:
      'הדבר הגרוע ביותר שיכול לקרות ברשת חירום הוא מכשיר שנראה זמין על המפה — *ובפועל כבוי, ריק או נשכח בארון*.\n\n' +
      'לכן כל מכשיר משדר "ציוץ" קצר עם מיקום ומצב סוללה, והמערכת מנטרת את הצי כולו ברקע. יורדת הסוללה מתחת ל-20%? נשלחת התראת טעינה לבעל המכשיר. לא התקבל שידור זמן רב? המכשיר מסומן כ"לא ודאי" ולא ייבחר כמענה הראשון לאירוע.\n\n' +
      'כך המפה שהמוקד רואה נשארת מפה של מכשירים שבאמת יגיעו.',
  },
};

const FALLBACK: Theme = {
  hero: 'from-slate-600 via-slate-700 to-slate-800',
  chip: 'bg-white/20 text-white',
  kicker: 'איפה דפי בתנועה',
  headline: 'רשת דפיברילטורים ניידים בזמן אמת',
  slogan: 'מיפוי דפיברילטורים בתנועה והנגשתם בשעת חירום — גם בלי קליטה סלולרית.',
  art: 'heart',
  stats: [],
  accent: { bar: 'border-slate-400', quote: 'bg-slate-50 border-slate-200', quoteText: 'text-slate-800', mark: 'text-slate-200', strong: 'text-slate-900' },
  body: 'התוכן טרם הוגדר. אדמין יכול לערוך דף זה בלוח הבקרה.',
};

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
      {/* ===== Hero — כותרת אמיתית וסיסמה, לא "דף שיווק" ===== */}
      <section className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${theme.hero} text-white shadow-lg`}>
        <div className="absolute inset-0 opacity-20"><Pattern /></div>
        <div className="relative p-8 md:p-12 flex items-center gap-8">
          <div className="flex-1">
            <span className={`inline-block ${theme.chip} text-xs font-bold px-3 py-1 rounded-full mb-4 backdrop-blur`}>
              {theme.kicker}
            </span>
            <h1 className="font-display text-4xl md:text-6xl leading-[1.15]">{page.title || theme.headline}</h1>
            <p className="mt-4 text-white/90 text-lg md:text-xl max-w-2xl leading-relaxed">{theme.slogan}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={theme.primary?.href ?? '/register'} className="bg-white text-slate-900 px-6 py-3 rounded-lg font-bold hover:bg-white/90 shadow">
                {theme.primary?.label ?? 'אני רוצה להצטרף →'}
              </Link>
              <Link href="/distress" className="border border-white/60 text-white px-6 py-3 rounded-lg font-semibold hover:bg-white/10">
                לראות את המערכת בפעולה
              </Link>
            </div>
          </div>
          <div className="hidden md:block w-44 lg:w-56 shrink-0 opacity-90"><Art kind={theme.art} /></div>
        </div>

        {/* מספרים שמסבירים למה זה דחוף */}
        {theme.stats.length > 0 && (
          <div className="relative border-t border-white/20 grid sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-white/20">
            {/* dir="auto" — בלעדיו מחרוזת כמו "7%–10%" מתהפכת בתוך עמוד RTL */}
            {theme.stats.map((s) => (
              <div key={s.l} className="p-5 text-center">
                <div dir="auto" className="text-2xl md:text-3xl font-extrabold">{s.v}</div>
                <div dir="auto" className="text-xs md:text-sm text-white/80 mt-1 leading-snug">{s.l}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ===== האיור המרכזי — לפי נושא הדף ===== */}
      {params.slug === 'join' && (
        <Figure title="ככה זה נראה כשקוראים לך"
          sub="ההתראה מגיעה לטלפון של המתנדב הקרוב ביותר — עם המרחק, זמן ההגעה ומסלול הניווט. גם דרך רשת LoRa, כשאין קליטה סלולרית.">
          <AlertScene />
        </Figure>
      )}
      {params.slug === 'buy' && (
        <Figure title="מה בעצם מקבלים" sub="מכשיר LoRa אחד — משדר, מקלט GPS, סוללה שמחזיקה ימים, ומארז שנצמד לתיק או לאופניים.">
          <DeviceScene />
        </Figure>
      )}
      {params.slug === 'hiker' && (
        <Figure title="גם כשאתם לא יכולים להגיד איפה אתם"
          sub="המסלול שסימנתם מראש והצ׳ק-אין האחרון מצמצמים את אזור החיפוש. מכאן המערכת מכוונת לשם מתנדב עם דפיברילטור.">
          <HikerScene />
        </Figure>
      )}
      {params.slug === 'maintain' && (
        <Figure title="הרשת בודקת את עצמה" sub="כל מכשיר מדווח מיקום ומצב סוללה. כשמשהו נחלש — ההתראה יוצאת אוטומטית, עוד לפני האירוע הבא.">
          <FleetHealthScene />
        </Figure>
      )}

      {/* ===== גוף התוכן (מ-CMS, עם ברירת מחדל) ===== */}
      <BodyProse text={page.body || theme.body} theme={theme} />

      {/* ===== סקשן ייחודי לפי נושא ===== */}
      {params.slug === 'join' && <SurvivalCurve />}
      {params.slug === 'join' && <JoinPaths />}
      {params.slug === 'buy' && <BuyCards />}
      {params.slug === 'hiker' && <HikerSteps />}
      {params.slug === 'maintain' && <MaintainCards />}

      {/* ===== CTA ===== */}
      <section className="bg-slate-900 text-white rounded-2xl p-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl md:text-3xl">{theme.cta?.title ?? 'הדקה שחסרה בשטח — היא אתם.'}</h3>
          <p className="text-slate-300 text-sm mt-1">{theme.cta?.sub ?? 'הרשמה לוקחת דקה, בלי סיסמה — פרטי קשר בלבד.'}</p>
        </div>
        <div className="flex gap-3">
          <Link href={theme.cta?.href ?? '/register'} className="bg-emergency text-white px-6 py-3 rounded-lg font-bold hover:opacity-90">
            {theme.cta?.label ?? 'להרשמה →'}
          </Link>
          <Link href="/" className="border border-slate-600 text-slate-200 px-6 py-3 rounded-lg hover:bg-slate-800">דף הבית</Link>
        </div>
      </section>

      {/* הערת שוליים — סימון הדף כדף שיווק נערך, בקטן ובתחתית */}
      <p className="text-center text-[11px] text-slate-400 pb-2">
        דף שיווק · התוכן נערך על ידי מנהל המערכת דרך לוח הבקרה
      </p>
    </div>
  );
}

// ---------- גוף הטקסט ----------
// במקום גוש אחיד: פסקת פתיחה גדולה בגופן תצוגה, פסקאות גוף מרווחות,
// והפסקה האחרונה כ"מסר סוגר" בכרטיס צבעוני. *כוכביות* בטקסט הופכות למילים מודגשות.
function BodyProse({ text, theme }: { text: string; theme: Theme }) {
  const paras = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const lede = paras[0] ?? '';
  const rest = paras.slice(1);
  const punch = rest.length > 1 ? rest.pop() : undefined; // הפסקה האחרונה — רק אם נשאר גוף טקסט

  return (
    <section className="bg-white rounded-2xl p-7 md:p-12 shadow-sm">
      <div className="max-w-3xl">
        {/* פסקת פתיחה — גדולה, בגופן תצוגה, עם פס צבע בצד */}
        <p className={`font-display border-r-4 ${theme.accent.bar} pr-5 md:pr-7 text-slate-900 text-2xl md:text-[2rem] leading-[1.5]`}>
          {inline(lede, theme.accent.strong)}
        </p>

        {/* פסקאות גוף — גדולות ומרווחות */}
        <div className="mt-8 space-y-6 text-slate-600 text-lg md:text-xl leading-[1.85]">
          {rest.map((p, i) => <p key={i}>{inline(p, theme.accent.strong)}</p>)}
        </div>

        {/* מסר סוגר */}
        {punch && (
          <div className={`relative mt-10 overflow-hidden rounded-2xl border border-r-[6px] ${theme.accent.quote} ${theme.accent.bar} p-6 md:p-8`}>
            <span className={`absolute -bottom-6 left-4 text-[7rem] leading-none select-none ${theme.accent.mark}`} aria-hidden>”</span>
            <p className={`font-display relative text-xl md:text-3xl leading-[1.5] ${theme.accent.quoteText}`}>
              {inline(punch, theme.accent.strong)}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

// הופך *טקסט בין כוכביות* למילים מודגשות בצבע הנושא.
function inline(text: string, strong: string) {
  return text.split(/\*([^*]+)\*/).map((part, i) =>
    i % 2 === 1 ? <strong key={i} className={`font-bold ${strong}`}>{part}</strong> : part
  );
}

// ---------- מסגרת אחידה לאיורים ----------
function Figure({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-2xl p-6 md:p-8 shadow-sm">
      <h2 className="font-display text-2xl md:text-3xl">{title}</h2>
      <p className="text-slate-500 text-sm mt-1 mb-5 max-w-2xl">{sub}</p>
      {children}
    </section>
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
      <h2 className="font-display text-2xl md:text-3xl mb-1">למה זמן זה חיים</h2>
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

// ---------- שלוש דרכים להצטרף (דף join) ----------
function JoinPaths() {
  const paths = [
    { e: '❤️', t: 'יש לכם דפיברילטור?', s: 'הירשמו, סמנו את המסלול הקבוע שלכם, וקבלו קריאה כשמישהו קרוב זקוק לו.' },
    { e: '📡', t: 'רוצים להגביר את הרשת?', s: 'מכשיר LoRa אחד בתיק הופך אתכם לממסר — גם בלי דפיברילטור משלכם.' },
    { e: '🥾', t: 'יוצאים לטיול?', s: 'הגדירו מסלול ושעת יציאה. אם משהו משתבש — נדע איפה לחפש אתכם.' },
  ];
  return (
    <section className="bg-white rounded-2xl p-6 md:p-8 shadow-sm">
      <h2 className="font-display text-2xl md:text-3xl mb-5">שלוש דרכים להיות חלק</h2>
      <div className="grid sm:grid-cols-3 gap-4">
        {paths.map((p) => (
          <div key={p.t} className="border rounded-xl p-5 bg-gradient-to-b from-white to-rose-50">
            <div className="text-3xl mb-2">{p.e}</div>
            <div className="font-bold">{p.t}</div>
            <div className="text-sm text-slate-500 mt-1 leading-relaxed">{p.s}</div>
          </div>
        ))}
      </div>
      <Link href="/register" className="inline-block mt-5 bg-emergency text-white px-5 py-2.5 rounded-lg font-semibold hover:opacity-90">
        להרשמה →
      </Link>
    </section>
  );
}

// ---------- שלושת השלבים של המטייל (דף hiker) ----------
function HikerSteps() {
  const steps = [
    { n: '1', t: 'מסמנים מסלול', s: 'לפני היציאה — מציירים על המפה את המסלול המתוכנן, מזינים שעת יציאה וקצב הליכה.' },
    { n: '2', t: 'שולחים צ׳ק-אין', s: 'בכל נקודה עם קליטה — לחיצה אחת מעדכנת איפה אתם באמת. כך אזור החיפוש נשאר מצומצם.' },
    { n: '3', t: 'לוחצים SOS', s: 'כשצריך עזרה — הקריאה יוצאת עם המיקום המדויק, ואם אין GPS — עם המיקום המוערך מהמסלול.' },
  ];
  return (
    <section className="bg-white rounded-2xl p-6 md:p-8 shadow-sm">
      <h2 className="font-display text-2xl md:text-3xl mb-5">שלושה שלבים, לפני ובמהלך הטיול</h2>
      <div className="grid sm:grid-cols-3 gap-4">
        {steps.map((s) => (
          <div key={s.n} className="border rounded-xl p-5 bg-gradient-to-b from-white to-amber-50">
            <div className="w-9 h-9 rounded-full bg-amber-500 text-white font-bold grid place-items-center mb-3">{s.n}</div>
            <div className="font-bold">{s.t}</div>
            <div className="text-sm text-slate-500 mt-1 leading-relaxed">{s.s}</div>
          </div>
        ))}
      </div>
      <Link href="/hiker" className="inline-block mt-5 bg-amber-600 text-white px-5 py-2.5 rounded-lg font-semibold hover:opacity-90">
        לאפליקציית המטייל →
      </Link>
    </section>
  );
}

// ---------- כרטיסי רכישה (דף buy) ----------
function BuyCards() {
  return (
    <section className="bg-white rounded-2xl p-6 md:p-8 shadow-sm">
      <h2 className="font-display text-2xl md:text-3xl mb-5">איפה קונים מכשיר LoRa (433MHz)</h2>
      <div className="grid sm:grid-cols-3 gap-4">
        {BUY_LINKS.map((b) => (
          <a key={b.url} href={b.url} target="_blank" rel="noopener noreferrer"
            className="group border rounded-xl p-4 hover:border-sky-400 hover:shadow-md transition bg-gradient-to-b from-white to-sky-50">
            <div className="w-12 h-12 mb-3 text-sky-500"><Art kind="lora" /></div>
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
    { e: '🔋', t: 'התראת סוללה', s: 'התראה אוטומטית לבעל המכשיר מתחת ל-20%' },
    { e: '🕒', t: 'סימון ותק', s: 'מכשיר שלא שידר מסומן כ"לא ודאי" ולא נבחר ראשון' },
  ];
  return (
    <section className="bg-white rounded-2xl p-6 md:p-8 shadow-sm">
      <h2 className="font-display text-2xl md:text-3xl mb-5">איך הרשת שומרת על עצמה</h2>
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

// ---------- איורי SVG קטנים (hero + כרטיסים) ----------
function Art({ kind }: { kind: Theme['art'] }) {
  if (kind === 'trail') {
    // שביל מתפתל עם סיכת מיקום — הסמל של דף המטייל
    return (
      <svg viewBox="0 0 120 120" className="w-full h-auto" aria-hidden>
        <path d="M96 106 C70 92 92 74 66 62 C44 52 66 36 40 26" fill="none" stroke="currentColor"
          strokeWidth="6" strokeLinecap="round" strokeDasharray="9 8" opacity="0.75" />
        <path d="M40 8 a18 18 0 0 1 18 18 c0 13 -18 28 -18 28 s-18 -15 -18 -28 a18 18 0 0 1 18 -18 z" fill="currentColor" />
        <circle cx="40" cy="26" r="6" fill="#fff" />
      </svg>
    );
  }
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

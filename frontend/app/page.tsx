// דף הבית — הסבר קצר על LoRa, תרשים המסלולים, קישורים לרכישה ולמד"א, וקול-קורא.
import Link from 'next/link';
import { redirect } from 'next/navigation';
import LoraDiagram from '@/components/LoraDiagram';
import { API_BASE } from '@/lib/api';
import { APP_ROLE, roleConfig } from '@/lib/role';

// כופה רינדור דינמי (בכל בקשה) כדי שתוכן השיווק הנערך ע"י האדמин יהיה עדכני.
export const dynamic = 'force-dynamic';

// שולף תוכן שיווקי מה-CMS (MongoDB). אם השרת לא זמין — מחזיר ברירת מחדל כדי שהדף לא ייפול.
async function getCta(): Promise<{ title: string; body: string }> {
  try {
    const res = await fetch(`${API_BASE}/api/marketing/home_cta`, { cache: 'no-store' });
    return await res.json();
  } catch {
    return { title: 'הצטרפו למיזם', body: '' };
  }
}

// שלושה אתרי רכישה ל-LoRa — עם הדגשת תדר 433MHz (דרישת המפרט).
const BUY_LINKS = [
  { name: 'LILYGO T3 / T-Beam (433MHz)', url: 'https://www.lilygo.cc/products/t-beam-v1-1-esp32-lora' },
  { name: 'Heltec WiFi LoRa 32 (433MHz)', url: 'https://heltec.org/project/wifi-lora-32-v3/' },
  { name: 'RAKwireless WisBlock (433MHz)', url: 'https://store.rakwireless.com/products/wisblock-meshtastic-starter-kit' },
];

export default async function HomePage() {
  // בפורטים של מתנדב/מטייל — דף הבית מפנה ישירות לאפליקציה של אותו תפקיד.
  if (APP_ROLE !== 'admin') redirect(roleConfig.home);

  const cta = await getCta();

  return (
    <div className="space-y-8">
      {/* כותרת + הסבר ב-3 שורות */}
      <section className="bg-white rounded-xl p-6 shadow-sm">
        <h1 className="text-2xl font-bold mb-3">מה זה LoRa ואיך הוא מציל חיים?</h1>
        <ol className="list-decimal pr-5 space-y-1 text-slate-700 leading-relaxed">
          <li><b>LoRa</b> היא טכנולוגיית רדיו לטווח ארוך (קילומטרים) בתדר חופשי <b>433MHz</b>, שעובדת גם בלי אינטרנט או קליטה סלולרית.</li>
          <li><b>Meshtastic</b> הופכת כל מכשיר ל<b>ממסר</b>: הודעת מצוקה קופצת ממכשיר למכשיר עד שמגיעה ל-Gateway (למשל אמבולנס) ומשם לשרת.</li>
          <li>כך אנחנו ממפים <b>דפיברילטורים ניידים בתנועה</b> ומכוונים את המתנדב הקרוב ביותר לזירה — במסלול אופניים, בזמן אמת.</li>
        </ol>
      </section>

      {/* תרשים המסלולים */}
      <section className="bg-white rounded-xl p-6 shadow-sm">
        <h2 className="text-xl font-bold mb-4">שני מסלולי קריאת מצוקה</h2>
        <LoraDiagram />
      </section>

      {/* קריאה לפעולה + קישורים */}
      <section className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h2 className="text-xl font-bold mb-2">{cta.title || 'הצטרפו למיזם'}</h2>
          <p className="text-slate-700 mb-4">{cta.body || 'בעלי דפיברילטורים ומתנדבי LoRa — הצטרפו לרשת שמצילה חיים בשטח.'}</p>
          <Link href="/register" className="inline-block bg-emergency text-white px-5 py-2 rounded-lg font-semibold hover:opacity-90">
            להרשמה למיזם →
          </Link>
        </div>

        <div className="bg-white rounded-xl p-6 shadow-sm">
          <h2 className="text-xl font-bold mb-2">רכישת מכשיר LoRa (תדר 433MHz)</h2>
          <ul className="space-y-2">
            {BUY_LINKS.map((b) => (
              <li key={b.url}>
                <a href={b.url} target="_blank" rel="noopener noreferrer" className="text-lora hover:underline">
                  🔗 {b.name}
                </a>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500 mt-3">הקפידו על דגם בתדר <b>433MHz</b> — התדר החופשי המורשה בישראל.</p>
        </div>
      </section>

      {/* דפי מידע (שיווק) — ניתנים לעריכה ע"י האדמין */}
      <section className="bg-white rounded-xl p-6 shadow-sm">
        <h2 className="text-xl font-bold mb-3">מידע נוסף</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Link href="/marketing/join" className="block border rounded-lg p-4 hover:border-lora hover:shadow-sm transition">
            <div className="text-2xl mb-1">🤝</div><div className="font-semibold">קול קורא להצטרפות</div>
            <div className="text-xs text-slate-500">למה כדאי להצטרף למיזם</div>
          </Link>
          <Link href="/marketing/hiker" className="block border rounded-lg p-4 hover:border-lora hover:shadow-sm transition">
            <div className="text-2xl mb-1">🥾</div><div className="font-semibold">יוצאים לטיול?</div>
            <div className="text-xs text-slate-500">מסלול, צ׳ק-אין ו-SOS למטיילים</div>
          </Link>
          <Link href="/marketing/buy" className="block border rounded-lg p-4 hover:border-lora hover:shadow-sm transition">
            <div className="text-2xl mb-1">🛒</div><div className="font-semibold">רכישת LoRa</div>
            <div className="text-xs text-slate-500">מכשירים בתדר 433MHz</div>
          </Link>
          <Link href="/marketing/maintain" className="block border rounded-lg p-4 hover:border-lora hover:shadow-sm transition">
            <div className="text-2xl mb-1">🔧</div><div className="font-semibold">אחזקה</div>
            <div className="text-xs text-slate-500">ניטור סוללה ותחזוקה</div>
          </Link>
        </div>
      </section>

      {/* קישור לתוכנית MDefi של מד"א */}
      <section className="bg-white rounded-xl p-6 shadow-sm">
        <h2 className="text-xl font-bold mb-2">דפיברילטורים נייחים</h2>
        <p className="text-slate-700 mb-2">המערכת שלנו משלימה את מערך הדפיברילטורים ה<b>נייחים</b> של מד"א:</p>
        <a href="https://www.mdais.org/about/mdefi" target="_blank" rel="noopener noreferrer" className="text-lora hover:underline">
          🔗 תוכנית MDefi של מד"א — רישום דפיברילטור
        </a>
      </section>
    </div>
  );
}

// שכבת גישה ל-API. מרכזת את כתובת השרת ואת פרטי ה-fetch כדי שלא יחזרו בכל דף.
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:4000';

// תקרת זמן לכל בקשה. בלעדיה, בקשה שנתקעה משאירה את המסך עם ספינר אין-סופי
// בלי שום הודעה — המשתמש לא יודע אם הוא ממתין או שנתקע.
//
// למה 90 שניות ולא 20: ב-Render בתוכנית החינמית שירות שלא קיבל בקשה 15 דקות נכבה,
// והבקשה הראשונה אחריו מחכה להתעוררות של *שני* שירותים (frontend + backend) —
// עד ~80 שניות. תקרה של 20 שניות הייתה הופכת "טעינה איטית" ל"שגיאה", כלומר
// מחליפה באג אחד באחר. 90 שניות עוברות את קור ההתחלה ועדיין חוסמות תקיעה אמיתית.
// מקומית זה לא מורגש: שרת שלא רץ נדחה מיד (connection refused) ולא מגיע לטיימאאוט.
export const REQUEST_TIMEOUT_MS = Number(process.env.NEXT_PUBLIC_REQUEST_TIMEOUT_MS ?? 90_000);

// fetch כללי שמחזיר JSON. credentials:'include' שולח את ה-refresh cookie לשרת.
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
      ...options,
    });
  } catch (err) {
    // מבדילים בין "לקח יותר מדי זמן" ל"אין חיבור בכלל" — שתי בעיות שונות למשתמש.
    const timedOut = err instanceof DOMException && err.name === 'TimeoutError';
    throw new Error(timedOut
      ? 'השרת לא הגיב בזמן — ייתכן שהוא מתעורר. נסו שוב'
      : 'אין חיבור לשרת');
  }
  if (!res.ok) {
    // מנסים לחלץ הודעת שגיאה מהשרת; אם אין — הודעה גנרית.
    const err = await res.json().catch(() => ({ error: 'שגיאת שרת' }));
    throw new Error(err.error ?? `שגיאה ${res.status}`);
  }
  return res.json() as Promise<T>;
}

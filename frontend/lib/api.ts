// שכבת גישה ל-API. מרכזת את כתובת השרת ואת פרטי ה-fetch כדי שלא יחזרו בכל דף.
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:4000';

// fetch כללי שמחזיר JSON. credentials:'include' שולח את ה-refresh cookie לשרת.
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
    ...options,
  });
  if (!res.ok) {
    // מנסים לחלץ הודעת שגיאה מהשרת; אם אין — הודעה גנרית.
    const err = await res.json().catch(() => ({ error: 'שגיאת שרת' }));
    throw new Error(err.error ?? `שגיאה ${res.status}`);
  }
  return res.json() as Promise<T>;
}

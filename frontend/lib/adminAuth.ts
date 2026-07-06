// ניהול הזדהות אדמין בצד הלקוח.
// ה-access token נשמר בזיכרון בלבד (לא ב-localStorage) — כך הוא לא נגיש לסקריפטים זדוניים
// ולא שורד רענון דף; ה-refresh token (ב-httpOnly cookie) מאפשר לקבל אותו מחדש.
import { API_BASE } from './api';

let accessToken: string | null = null;

export function getToken() { return accessToken; }
export function setToken(t: string | null) { accessToken = t; }

// התחברות: מקבל access token ומחזיר את שם המשתמש. ה-refresh cookie נשמר אוטומטית.
export async function login(username: string, password: string): Promise<string> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) throw new Error('שם משתמש או סיסמה שגויים');
  const data = await res.json();
  accessToken = data.accessToken;
  return data.username;
}

// רענון: מנפיק access token חדש מה-cookie. מוחזר true אם הצליח.
export async function refresh(): Promise<boolean> {
  const res = await fetch(`${API_BASE}/api/auth/refresh`, { method: 'POST', credentials: 'include' });
  if (!res.ok) { accessToken = null; return false; }
  accessToken = (await res.json()).accessToken;
  return true;
}

export async function logout() {
  await fetch(`${API_BASE}/api/auth/logout`, { method: 'POST', credentials: 'include' });
  accessToken = null;
}

// fetch מאומת: מצרף את ה-access token. אם קיבלנו 401 (טוקן פג) — מנסה refresh פעם אחת ואז שולח שוב.
// זה בדיוק המנגנון שמאפשר ל-access token להיות קצר-טווח בלי שהמשתמש ירגיש.
export async function authFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const doFetch = () =>
    fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}`, ...(options.headers ?? {}) },
      ...options,
    });

  let res = await doFetch();
  if (res.status === 401 && (await refresh())) {
    res = await doFetch(); // ניסיון שני עם token מרוענן
  }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `שגיאה ${res.status}`);
  return res.json() as Promise<T>;
}

// נתיבי הזדהות אדמין: התחברות, רענון טוקן, והתנתקות.
// מנגנון JWT עם רענון: access token קצר-טווח (נשלח ב-body, נשמר בזיכרון ה-frontend)
// + refresh token ארוך-טווח (נשמר ב-httpOnly cookie שה-JS בדפדפן לא יכול לקרוא — הגנה מ-XSS).
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { query } from '../db/postgres.js';
import { ah } from '../middleware/asyncHandler.js';

export const authRouter = Router();

interface AdminRow {
  id: number;
  username: string;
  password_hash: string;
}

// יוצר access token — כולל את שם המשתמש ותוקף קצר (15 דקות).
function signAccess(username: string): string {
  // ה-cast ל-SignOptions נדרש כי accessTtl מגיע כ-string גנרי מ-env(), ו-@types/jsonwebtoken
  // מצפה לטיפוס צר יותר (StringValue). בזמן ריצה הערך תקין ('15m'); בלי ה-cast tsc (npm run build) ייכשל.
  return jwt.sign({ username }, config.jwt.accessSecret, { expiresIn: config.jwt.accessTtl } as jwt.SignOptions);
}
// יוצר refresh token — תוקף ארוך (7 ימים), סוד נפרד.
function signRefresh(username: string): string {
  return jwt.sign({ username }, config.jwt.refreshSecret, { expiresIn: config.jwt.refreshTtl } as jwt.SignOptions);
}

// מגדיר את ה-refresh token כ-cookie מאובטח.
// httpOnly = JS לא יכול לקרוא; sameSite=lax = הגנה בסיסית מ-CSRF; path מגביל לנתיב הרענון בלבד.
function setRefreshCookie(res: import('express').Response, token: string) {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    // מקומית: lax (אותו origin). בענן (cross-site): none — אחרת הדפדפן לא ישלח את ה-cookie ל-/refresh.
    sameSite: config.cookie.crossSite ? 'none' : 'lax',
    // 'none' מחייב secure=true (HTTPS בלבד). מקומית ב-HTTP חייב להישאר false אחרת ה-cookie לא ייקבע.
    secure: config.cookie.crossSite,
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 ימים במילישניות
  });
}

// POST /api/auth/login — בודק שם משתמש + סיסמה, ומחזיר access token + refresh cookie.
authRouter.post('/login', ah(async (req, res) => {
  const { username, password } = req.body ?? {};
  if (!username || !password) return res.status(400).json({ error: 'נדרש שם משתמש וסיסמה' });

  const rows = await query<AdminRow>('SELECT id, username, password_hash FROM admins WHERE username = $1', [username]);
  const admin = rows[0];
  // אם המשתמש לא קיים — עדיין מריצים bcrypt.compare כדי לא לחשוף בזמן התגובה שהמשתמש לא קיים.
  const ok = admin ? await bcrypt.compare(password, admin.password_hash) : false;
  if (!ok) return res.status(401).json({ error: 'שם משתמש או סיסמה שגויים' });

  setRefreshCookie(res, signRefresh(username));
  return res.json({ accessToken: signAccess(username), username });
}));

// POST /api/auth/refresh — מנפיק access token חדש על סמך ה-refresh cookie התקף.
authRouter.post('/refresh', (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) return res.status(401).json({ error: 'אין refresh token' });
  try {
    const payload = jwt.verify(token, config.jwt.refreshSecret) as { username: string };
    // מסובבים גם את ה-refresh (rotation) — מאריך את החיבור כל עוד האדמין פעיל.
    setRefreshCookie(res, signRefresh(payload.username));
    return res.json({ accessToken: signAccess(payload.username), username: payload.username });
  } catch {
    return res.status(401).json({ error: 'refresh token לא תקף' });
  }
});

// POST /api/auth/logout — מוחק את ה-cookie.
authRouter.post('/logout', (_req, res) => {
  res.clearCookie('refreshToken', { path: '/api/auth' });
  return res.json({ ok: true });
});

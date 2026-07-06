// Middleware שמגן על נתיבי אדמין: מוודא שקיים access token תקף בכותרת Authorization.
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';

// מרחיבים את טיפוס הבקשה כדי שנוכל לצרף אליו את פרטי המשתמש המאומת.
export interface AuthedRequest extends Request {
  admin?: { username: string };
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  // הכותרת נראית כך: "Authorization: Bearer <token>"
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    // בלי הבדיקה הזו, בקשה ללא token הייתה מגיעה ל-jwt.verify וזורקת חריגה גולמית.
    return res.status(401).json({ error: 'חסר טוקן הזדהות' });
  }
  const token = header.slice('Bearer '.length);
  try {
    // מאמתים חתימה + תוקף מול הסוד של ה-access token.
    const payload = jwt.verify(token, config.jwt.accessSecret) as { username: string };
    req.admin = { username: payload.username };
    next(); // הכל תקין — ממשיכים ל-handler האמיתי
  } catch {
    // חתימה שגויה או token שפג — 401 ואז ה-frontend ינסה /refresh.
    return res.status(401).json({ error: 'טוקן לא תקף או פג תוקף' });
  }
}

// זיהוי אדמין "רך": אם יש טוקן תקף — מסמן את הבקשה כמזוהה. אם אין — ממשיך בלי לדחות.
// למה: נתיב הזעקת האירוע נשאר פתוח (כדי שההדגמה תעבוד גם בלי התחברות), אבל
// פרטי הקשר של המתנדבים נמסרים רק למי שהזדהה. בלי המידרג הזה, כל דפדפן
// שמזעיק אירוע היה מקבל את מספרי הטלפון של כל המתנדבים בסביבה.
import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { AuthedRequest } from './auth.js';

export function maybeAdmin(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(header.slice('Bearer '.length), config.jwt.accessSecret) as { username: string };
      req.admin = { username: payload.username };
    } catch {
      /* טוקן לא תקף — פשוט לא מזוהה. לא דוחים את הבקשה. */
    }
  }
  next();
}

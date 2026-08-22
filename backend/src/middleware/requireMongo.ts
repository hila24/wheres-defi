// שומר על נתיבים שתלויים ב-MongoDB.
// בלעדיו, Mongo שלא זמין היה מפיל את הבקשה בשגיאה סתומה (או תולה אותה,
// כי Express 4 לא לוכד דחיות של async handlers). כאן מחזירים 503 מסודר.
import { Request, Response, NextFunction } from 'express';
import { mongoReady } from '../db/mongo.js';

export function requireMongo(_req: Request, res: Response, next: NextFunction) {
  if (!mongoReady()) {
    return res.status(503).json({
      error: 'מסד המסמכים (MongoDB) אינו זמין כרגע. שאר המערכת — מפה, מתנדבים והרשמה — עובדת.',
    });
  }
  next();
}

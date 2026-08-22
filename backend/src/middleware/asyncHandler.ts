// עוטף ל-handlers אסינכרוניים.
//
// Express 4 לא מעביר דחיות של async handlers ל-middleware השגיאות: חריגה בתוך
// handler שמסומן async נופלת ל-unhandledRejection, שרק רושם ליומן — והבקשה
// *נשארת פתוחה לנצח* בלי שום תשובה. בצד הלקוח זה ספינר אין-סופי.
// שני טריגרים ריאליים: מסד שנרדם (Neon בתוכנית חינמית), ו-id לא-מספרי בכתובת.
//
// ah() הופך כל דחייה לקריאה ל-next(err), וכך ה-handler ב-index.ts מחזיר 500 מסודר.
import { Request, Response, NextFunction, RequestHandler } from 'express';

type AsyncFn = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

export function ah(fn: AsyncFn): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// מזהה מספרי מהכתובת. Number('abc') הוא NaN, ו-NaN שנשלח ל-Postgres כפרמטר
// לעמודת integer זורק שגיאת טיפוס — שבלי ah() הייתה תולה את הבקשה.
// מחזיר null על קלט לא תקין, כדי שה-route יחזיר 400 במקום להיכשל.
export function parseId(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

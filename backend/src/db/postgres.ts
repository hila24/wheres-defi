// חיבור ל-PostgreSQL באמצעות הספרייה הרשמית pg.
// אנחנו משתמשים ב-Pool (מאגר חיבורים) ולא בחיבור בודד — כך בקשות מקבילות
// חולקות חיבורים פתוחים במקום לפתוח חיבור חדש (יקר) לכל שאילתה.
import pg from 'pg';
import { config } from '../config.js';

const { Pool } = pg;

// יצירת מאגר החיבורים פעם אחת עבור כל חיי התהליך.
export const pool = new Pool({ connectionString: config.pg.connectionString });

// עוטף את pool.query עם טיפוסים גנריים כדי שהקוד הקורא יקבל שורות מוקלדות.
// text = שאילתת SQL עם placeholders ($1,$2), params = הערכים שיוחלפו בבטחה.
// שימוש ב-placeholders (ולא הדבקת מחרוזות) מונע SQL injection.
export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const result = await pool.query<T>(text, params);
  return result.rows;
}

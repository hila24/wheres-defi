// טוען את משתני הסביבה מקובץ .env אל process.env.
// אם נוריד את השורה הזו — כל הערכים למטה יהיו undefined והשרת ייפול בהתחברות ל-DB.
import 'dotenv/config';

// פונקציית עזר: מחזירה משתנה סביבה, ואם חסר — נופלת לברירת מחדל.
function env(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

// אובייקט קונפיגורציה מרוכז — כל שאר הקוד מייבא מכאן ולא ניגש ל-process.env ישירות.
export const config = {
  port: Number(env('PORT', '4000')),
  // מקורות מותרים ל-CORS. שלושת הפורטים של האפליקציות (אדמין/מתנדב/מטייל) + אפשרות להרחבה דרך env.
  frontendOrigins: env('FRONTEND_ORIGINS', 'http://localhost:3000,http://localhost:3001,http://localhost:3002')
    .split(',')
    .map((s) => s.trim()),

  pg: {
    connectionString: env('PG_CONNECTION_STRING', 'postgresql://localhost:5432/wheresdefi'),
  },
  mongo: {
    uri: env('MONGO_URI', 'mongodb://localhost:27017'),
    db: env('MONGO_DB', 'wheresdefi'),
  },

  jwt: {
    accessSecret: env('JWT_ACCESS_SECRET', 'dev-access-secret'),
    refreshSecret: env('JWT_REFRESH_SECRET', 'dev-refresh-secret'),
    accessTtl: env('ACCESS_TOKEN_TTL', '15m'),
    refreshTtl: env('REFRESH_TOKEN_TTL', '7d'),
  },

  admin: {
    username: env('ADMIN_USERNAME', 'micha'),
    password: env('ADMIN_PASSWORD', '1234'),
  },

  ors: {
    apiKey: env('ORS_API_KEY', ''),
  },
  telemetry: {
    // כל כמה זמן מכשיר LoRa אקראי "משדר" מעצמו (ה"עדכון השקט" מהמפרט).
    // ברירת המחדל 5 דקות — קצב שנראה אמיתי. להדגמה חיה אפשר להוריד ל-30000 (30 שנ׳),
    // ו-0 מכבה את הטיימר לגמרי.
    intervalMs: Number(env('TELEMETRY_INTERVAL_MS', String(5 * 60 * 1000))),
  },

  cookie: {
    // כש-frontend (Vercel) ו-backend (Render) יושבים בדומיינים שונים, ה-refresh cookie הוא "cross-site".
    // דפדפן שולח cookie כזה רק אם הוא SameSite=None + Secure. מקומית (אותו localhost) משאירים lax/לא-secure.
    // ב-Render מגדירים COOKIE_CROSS_SITE=true. אם נוריד את זה — בענן ההזדהות תיכשל כי ה-cookie לא יישלח.
    crossSite: env('COOKIE_CROSS_SITE', 'false') === 'true',
  },
};

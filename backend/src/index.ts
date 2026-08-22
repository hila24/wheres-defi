// נקודת הכניסה של שרת ה-Express (שרת 2). מרכיב את כל החלקים:
// חיבורי DB, middleware, נתיבי API, ו-Socket.IO לזמן אמת.
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createServer } from 'http';
import { config } from './config.js';
import { connectMongo, retryMongoInBackground } from './db/mongo.js';
import { initRealtime } from './realtime.js';
import { startChirpScheduler } from './services/chirpScheduler.js';
import { requireMongo } from './middleware/requireMongo.js';
import { authRouter } from './routes/auth.js';
import { registerRouter } from './routes/register.js';
import { devicesRouter } from './routes/devices.js';
import { incidentsRouter } from './routes/incidents.js';
import { hikersRouter } from './routes/hikers.js';
import { marketingRouter } from './routes/marketing.js';
import { simulatorRouter } from './routes/simulator.js';

async function main() {
  // מתחברים ל-MongoDB לפני שמתחילים להאזין (כדי שהנתיבים יקבלו חיבור מוכן).
  // Mongo לא חוסם את עליית השרת. אם הקלאסטר לא זמין (מושהה/נמחק/DNS),
  // כל מה שמבוסס Postgres — מפה, מתנדבים, הרשמה — חייב להמשיך לעבוד.
  // בלי ה-try הזה, כשל אחד ב-Mongo מפיל את כל ה-API.
  try {
    await connectMongo();
  } catch (err) {
    console.error('⚠️  MongoDB לא זמין:', (err as Error).message);
    console.error('   השרת עולה בלעדיו. נתיבי incidents/marketing/simulator יחזירו 503.');
    retryMongoInBackground();
  }

  const app = express();

  // CORS: מתירים בקשות משלושת פורטי ה-frontend (אדמין/מתנדב/מטייל), עם credentials (ל-refresh cookie).
  app.use(cors({ origin: config.frontendOrigins, credentials: true }));
  app.use(express.json());   // פיענוח גוף בקשות JSON
  app.use(cookieParser());   // קריאת cookies (ל-refresh token)

  // בדיקת חיים פשוטה.
  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  // חיבור כל נתיבי ה-API תחת /api.
  app.use('/api/auth', authRouter);
  app.use('/api/register', registerRouter);
  app.use('/api/devices', devicesRouter);
  app.use('/api/incidents', requireMongo, incidentsRouter);
  app.use('/api/hikers/:id/sos', requireMongo);
  app.use('/api/hikers', hikersRouter);
  app.use('/api/marketing', requireMongo, marketingRouter);
  app.use('/api/simulator', requireMongo, simulatorRouter);

  // Middleware לטיפול בשגיאות: תופס חריגות שנזרקו ב-handlers ומחזיר JSON במקום להפיל את הבקשה.
  // 4 הפרמטרים (כולל err) הם מה שמסמן ל-Express שזה handler לשגיאות.
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('שגיאת בקשה:', err);
    if (!res.headersSent) res.status(500).json({ error: 'שגיאת שרת פנימית' });
  });

  // עוטפים את Express בשרת HTTP כדי ש-Socket.IO ישב על אותו פורט.
  const httpServer = createServer(app);
  initRealtime(httpServer);

  httpServer.listen(config.port, () => {
    console.log(`🚀 שרת ה-API רץ על http://localhost:${config.port}`);
    // מכשירי ה-LoRa "משדרים" מעצמם מכאן והלאה — בלי התערבות אנושית.
    startChirpScheduler();
  });
}

main().catch((err) => {
  console.error('❌ עליית השרת נכשלה:', err);
  process.exit(1);
});

// רשת ביטחון: שגיאה לא-מטופלת בבקשה כלשהי לא תפיל את כל השרת (קריטי בזמן הדגמה/הגנה).
// רק רושמים ליומן — התהליך ממשיך לרוץ ולשרת בקשות אחרות.
process.on('unhandledRejection', (reason) => console.error('⚠️ unhandledRejection:', reason));
process.on('uncaughtException', (err) => console.error('⚠️ uncaughtException:', err));

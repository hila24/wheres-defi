// דוחף את תוכן דפי השיווק ל-MongoDB — ורק אותו.
// למה קיים: `npm run seed` מאפס גם את Postgres (TRUNCATE), ולכן אסור להריץ אותו
// מול הענן אחרי שיש שם נרשמים אמיתיים. הסקריפט הזה נוגע ב-marketing_pages בלבד.
//
// הרצה מול הענן:
//   MONGO_URI='<atlas-uri>' MONGO_DB=wheresdefi npm run marketing
import { connectMongo, getDb, collections } from './db/mongo.js';
import { MARKETING_PAGES } from './data/marketingPages.js';
import { config } from './config.js';

async function main() {
  const target = config.mongo.uri.includes('localhost') ? 'מקומי' : 'ענן';
  console.log(`📤 דוחף ${MARKETING_PAGES.length} דפי שיווק ל-Mongo (${target})…`);
  await connectMongo();
  const col = getDb().collection(collections.marketing);
  for (const p of MARKETING_PAGES) {
    await col.updateOne({ slug: p.slug }, { $set: { ...p, updatedAt: new Date() } }, { upsert: true });
    console.log(`  ✔ ${p.slug} — ${p.title}`);
  }
  console.log('✅ הסתיים. Postgres לא נגעו בו.');
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ דחיפת התוכן נכשלה:', (err as Error).message);
  process.exit(1);
});

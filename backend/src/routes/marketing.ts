// דפי שיווק הניתנים לעריכה ע"י האדמין — CMS פשוט מעל MongoDB.
// קריאה ציבורית (דף הבית), עריכה מוגנת-אדמין. מסמכים גמישים = שימוש טבעי ב-NoSQL.
import { Router } from 'express';
import { getDb, collections } from '../db/mongo.js';
import { requireAdmin } from '../middleware/auth.js';

export const marketingRouter = Router();

// GET /api/marketing/:slug — מחזיר את תוכן הדף לפי מזהה (למשל 'home', 'buy', 'maintain').
marketingRouter.get('/:slug', async (req, res) => {
  const doc = await getDb().collection(collections.marketing).findOne({ slug: req.params.slug });
  // אם הדף לא נמצא — מחזירים אובייקט ריק כדי שה-frontend לא ייפול.
  res.json(doc ?? { slug: req.params.slug, title: '', body: '' });
});

// GET /api/marketing — כל הדפים (למסך האדמין).
marketingRouter.get('/', async (_req, res) => {
  const docs = await getDb().collection(collections.marketing).find({}).toArray();
  res.json(docs);
});

// PUT /api/marketing/:slug — יצירה/עדכון תוכן דף (מוגן אדמין, upsert).
marketingRouter.put('/:slug', requireAdmin, async (req, res) => {
  const { title, body } = req.body ?? {};
  await getDb()
    .collection(collections.marketing)
    .updateOne(
      { slug: req.params.slug },
      { $set: { slug: req.params.slug, title: title ?? '', body: body ?? '', updatedAt: new Date() } },
      { upsert: true }
    );
  res.json({ ok: true });
});

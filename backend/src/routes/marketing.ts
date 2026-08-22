// דפי שיווק הניתנים לעריכה ע"י האדמין — CMS פשוט מעל MongoDB.
// קריאה ציבורית (דף הבית), עריכה מוגנת-אדמין. מסמכים גמישים = שימוש טבעי ב-NoSQL.
import { Router } from 'express';
import { getDb, collections } from '../db/mongo.js';
import { requireAdmin } from '../middleware/auth.js';
import { ah } from '../middleware/asyncHandler.js';

export const marketingRouter = Router();

// GET /api/marketing — כל הדפים (למסך האדמין).
// חייב להיות מוגדר לפני '/:slug', אחרת '/' לא היה מגיע לכאן.
marketingRouter.get('/', ah(async (_req, res) => {
  const docs = await getDb().collection(collections.marketing).find({}).toArray();
  res.json(docs);
}));

// GET /api/marketing/:slug — מחזיר את תוכן הדף לפי מזהה (למשל 'home_cta', 'buy', 'maintain').
marketingRouter.get('/:slug', ah(async (req, res) => {
  const doc = await getDb().collection(collections.marketing).findOne({ slug: req.params.slug });
  // אם הדף לא נמצא — מחזירים אובייקט ריק כדי שה-frontend לא ייפול.
  res.json(doc ?? { slug: req.params.slug, title: '', body: '' });
}));

// PUT /api/marketing/:slug — יצירה/עדכון תוכן דף (מוגן אדמין, upsert).
marketingRouter.put('/:slug', requireAdmin, ah(async (req, res) => {
  const { title, body } = req.body ?? {};
  await getDb()
    .collection(collections.marketing)
    .updateOne(
      { slug: req.params.slug },
      { $set: { slug: req.params.slug, title: title ?? '', body: body ?? '', updatedAt: new Date() } },
      { upsert: true }
    );
  res.json({ ok: true });
}));

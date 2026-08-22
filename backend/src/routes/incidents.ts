// נתיב האירועים — הלב של תרחיש המצוקה (End-to-End).
// קבלת קריאה → geo-fencing → בחירת מתנדב → מסלול אופניים → התראה היברידית → שמירה + שידור זמן-אמת.
import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDb, collections } from '../db/mongo.js';
import { createIncident, redactContact } from '../services/incident.js';
import { emit } from '../realtime.js';
import { ah } from '../middleware/asyncHandler.js';
import { maybeAdmin } from '../middleware/maybeAdmin.js';
import { AuthedRequest } from '../middleware/auth.js';

export const incidentsRouter = Router();

// POST /api/incidents — מזעיק אירוע חדש במיקום נתון (לחיצה ידנית על המפה).
// הנתיב פתוח במכוון כדי שההדגמה תעבוד גם בלי התחברות, אבל פרטי הקשר של המתנדבים
// מוחזרים רק למוקד מזוהה (maybeAdmin). מי שלא הזדהה מקבל את אותו אירוע בלי טלפונים.
incidentsRouter.post('/', maybeAdmin, ah(async (req: AuthedRequest, res) => {
  const { lat, lon, radiusMeters } = req.body ?? {};
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return res.status(400).json({ error: 'נדרשות קואורדינטות lat ו-lon' });
  }
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return res.status(400).json({ error: 'קואורדינטות מחוץ לתחום' });
  }
  // כל הלוגיקה בשירות המשותף (geo-fencing → מתנדב → מסלול → התראה → שידור).
  const payload = await createIncident({ lat, lon, radiusMeters, source: 'manual' });
  return res.status(201).json(req.admin ? payload : redactContact(payload));
}));

// GET /api/incidents — היסטוריית אירועים (למסך האדמין).
incidentsRouter.get('/', ah(async (_req, res) => {
  const docs = await getDb()
    .collection(collections.incidents)
    .find({})
    .sort({ createdAt: -1 })
    .limit(50)
    .toArray();
  return res.json(docs);
}));

// POST /api/incidents/:id/ack — מתנדב מאשר הגעה; מעדכן סטטוס ומשדר עדכון.
incidentsRouter.post('/:id/ack', ah(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'מזהה אירוע לא תקין' });
  const result = await getDb()
    .collection(collections.incidents)
    .updateOne({ _id: new ObjectId(id) }, { $set: { status: 'responder_on_way', ackAt: new Date() } });
  if (result.matchedCount === 0) return res.status(404).json({ error: 'אירוע לא נמצא' });
  emit('incident:ack', { incidentId: id });
  return res.json({ ok: true });
}));

// נתיב האירועים — הלב של תרחיש המצוקה (End-to-End).
// קבלת קריאה → geo-fencing → בחירת מתנדב → מסלול אופניים → התראה היברידית → שמירה + שידור זמן-אמת.
import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDb, collections } from '../db/mongo.js';
import { createIncident } from '../services/incident.js';
import { emit } from '../realtime.js';

export const incidentsRouter = Router();

// POST /api/incidents — מזעיק אירוע חדש במיקום נתון (לחיצה ידנית על המפה).
incidentsRouter.post('/', async (req, res) => {
  const { lat, lon, radiusMeters } = req.body ?? {};
  if (typeof lat !== 'number' || typeof lon !== 'number') {
    return res.status(400).json({ error: 'נדרשות קואורדינטות lat ו-lon' });
  }
  try {
    // כל הלוגיקה בשירות המשותף (geo-fencing → מתנדב → מסלול → התראה → שידור).
    const payload = await createIncident({ lat, lon, radiusMeters, source: 'manual' });
    return res.status(201).json(payload);
  } catch (err) {
    console.error('שגיאת אירוע:', err);
    return res.status(500).json({ error: 'יצירת האירוע נכשלה' });
  }
});

// GET /api/incidents — היסטוריית אירועים (למסך האדמין).
incidentsRouter.get('/', async (_req, res) => {
  const docs = await getDb()
    .collection(collections.incidents)
    .find({})
    .sort({ createdAt: -1 })
    .limit(50)
    .toArray();
  return res.json(docs);
});

// POST /api/incidents/:id/ack — מתנדב מאשר הגעה; מעדכן סטטוס ומשדר עדכון.
incidentsRouter.post('/:id/ack', async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'מזהה אירוע לא תקין' });
  await getDb()
    .collection(collections.incidents)
    .updateOne({ _id: new ObjectId(id) }, { $set: { status: 'responder_on_way', ackAt: new Date() } });
  emit('incident:ack', { incidentId: id });
  return res.json({ ok: true });
});

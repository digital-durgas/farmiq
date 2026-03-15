const express = require('express');
const router  = express.Router();
const { db }  = require('../db/init');
const { authMiddleware } = require('../middleware/auth');

router.get('/', authMiddleware, async (req, res) => {
  try {
    const fields = await db.all(`
      SELECT f.*, s.ph, s.nitrogen, s.phosphorus, s.potassium, s.organic_matter, s.moisture
      FROM fields f
      LEFT JOIN soil_data s ON s.field_id = f.id
        AND s.id = (SELECT MAX(id) FROM soil_data WHERE field_id = f.id)
      WHERE f.user_id=? ORDER BY f.created_at DESC`, [req.user.id]);
    res.json(fields);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { field_name, area_acres, soil_type, irrigation, current_crop } = req.body;
    if (!field_name || !area_acres) return res.status(400).json({ error: 'Field name and area required' });
    const r = await db.run(
      `INSERT INTO fields (user_id,field_name,area_acres,soil_type,irrigation,current_crop) VALUES (?,?,?,?,?,?)`,
      [req.user.id, field_name, area_acres, soil_type||null, irrigation||null, current_crop||null]
    );
    res.json({ id: r.lastInsertRowid, message: 'Field added successfully' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { field_name, area_acres, soil_type, irrigation, current_crop } = req.body;
    const field = await db.get('SELECT id FROM fields WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    if (!field) return res.status(404).json({ error: 'Field not found' });
    await db.run(
      `UPDATE fields SET field_name=?,area_acres=?,soil_type=?,irrigation=?,current_crop=? WHERE id=?`,
      [field_name, area_acres, soil_type||null, irrigation||null, current_crop||null, req.params.id]
    );
    res.json({ message: 'Field updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const field = await db.get('SELECT id FROM fields WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    if (!field) return res.status(404).json({ error: 'Field not found' });
    await db.run('DELETE FROM soil_data WHERE field_id=?', [req.params.id]);
    await db.run('DELETE FROM fields WHERE id=?', [req.params.id]);
    res.json({ message: 'Field deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/:id/soil', authMiddleware, async (req, res) => {
  try {
    const { ph, nitrogen, phosphorus, potassium, organic_matter, moisture } = req.body;
    const field = await db.get('SELECT id FROM fields WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    if (!field) return res.status(404).json({ error: 'Field not found' });
    await db.run(
      `INSERT INTO soil_data (field_id,ph,nitrogen,phosphorus,potassium,organic_matter,moisture) VALUES (?,?,?,?,?,?,?)`,
      [req.params.id, ph||null, nitrogen||null, phosphorus||null, potassium||null, organic_matter||null, moisture||null]
    );
    res.json({ message: 'Soil data saved' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
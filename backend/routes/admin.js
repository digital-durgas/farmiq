const express = require('express');
const router  = express.Router();
const { db }  = require('../db/init');
const { adminMiddleware } = require('../middleware/auth');

router.get('/stats', adminMiddleware, async (req, res) => {
  try {
    const totalUsers  = (await db.get("SELECT COUNT(*) as c FROM users WHERE role='farmer'")).c;
    const totalFields = (await db.get('SELECT COUNT(*) as c FROM fields')).c;
    const totalAlerts = (await db.get('SELECT COUNT(*) as c FROM weather_alerts')).c;
    const totalRecs   = (await db.get('SELECT COUNT(*) as c FROM recommendations')).c;
    const recentUsers = await db.all(
      "SELECT id,name,email,district,land_acres,created_at FROM users WHERE role='farmer' ORDER BY created_at DESC LIMIT 10"
    );
    res.json({ totalUsers, totalFields, totalAlerts, totalRecs, recentUsers });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.get('/users', adminMiddleware, async (req, res) => {
  try {
    res.json(await db.all(
      "SELECT id,name,email,role,phone,village,district,land_acres,created_at FROM users ORDER BY created_at DESC"
    ));
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.delete('/users/:id', adminMiddleware, async (req, res) => {
  try {
    await db.run('DELETE FROM recommendations WHERE user_id=?', [req.params.id]);
    await db.run('DELETE FROM soil_data WHERE field_id IN (SELECT id FROM fields WHERE user_id=?)', [req.params.id]);
    await db.run('DELETE FROM fields WHERE user_id=?', [req.params.id]);
    await db.run('DELETE FROM users WHERE id=?', [req.params.id]);
    res.json({ message: 'User deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.get('/market', adminMiddleware, async (req, res) => {
  try {
    res.json(await db.all('SELECT * FROM market_prices ORDER BY crop_name'));
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

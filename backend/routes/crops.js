const express = require('express');
const router  = express.Router();
const { db }  = require('../db/init');
const { authMiddleware } = require('../middleware/auth');

function scoreCrop(crop, soil, weather) {
  let score = 0, reasons = [];

  // pH score (25 pts)
  if (soil.ph >= crop.min_ph && soil.ph <= crop.max_ph) {
    score += 25; reasons.push('Soil pH ' + soil.ph + ' is ideal');
  } else {
    score += Math.max(0, 25 - Math.min(Math.abs(soil.ph - crop.min_ph), Math.abs(soil.ph - crop.max_ph)) * 10);
    reasons.push('Soil pH slightly outside ideal range');
  }

  // Moisture score (20 pts)
  if (soil.moisture >= 50 && soil.moisture <= 80) {
    score += 20; reasons.push('Soil moisture is optimal');
  } else if (soil.moisture >= 40) {
    score += 12;
  } else {
    score += 5; reasons.push('Low moisture — irrigation needed');
  }

  // Nitrogen score (15 pts)
  if (soil.nitrogen >= 40) {
    score += 15; reasons.push('Good nitrogen level');
  } else if (soil.nitrogen >= 20) {
    score += 8; reasons.push('Moderate nitrogen — top-dressing recommended');
  } else {
    score += 3; reasons.push('Low nitrogen — apply urea before sowing');
  }

  // Temperature score (20 pts)
  if (weather.temp >= crop.min_temp && weather.temp <= crop.max_temp) {
    score += 20; reasons.push('Temperature is suitable');
  } else {
    score += 5; reasons.push('Temperature outside optimal range');
  }

  // Rainfall score (20 pts)
  if (weather.rainfall >= crop.min_rainfall && weather.rainfall <= crop.max_rainfall) {
    score += 20; reasons.push('Annual rainfall matches requirement');
  } else if (weather.rainfall >= crop.min_rainfall * 0.7) {
    score += 12;
  } else {
    score += 4; reasons.push('Insufficient rainfall — irrigation essential');
  }

  return { score: Math.round(score), reasons };
}

router.get('/', async (req, res) => {
  try {
    res.json(await db.all('SELECT * FROM crops ORDER BY name'));
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/recommend', authMiddleware, async (req, res) => {
  try {
    const { field_id } = req.body;
    let soil = { ph: 6.8, nitrogen: 30, phosphorus: 40, potassium: 200, moisture: 60 };
    if (field_id) {
      const s = await db.get('SELECT * FROM soil_data WHERE field_id=? ORDER BY id DESC LIMIT 1', [field_id]);
      if (s) soil = s;
    }
    const weather = { temp: 34, rainfall: 850 };
    const crops = await db.all('SELECT * FROM crops');
    const results = crops
      .map(c => ({ ...c, ...scoreCrop(c, soil, weather) }))
      .sort((a, b) => b.score - a.score);

    if (field_id && results.length) {
      const top = results[0];
      await db.run(
        `INSERT INTO recommendations (user_id,field_id,crop_id,score,reason) VALUES (?,?,?,?,?)`,
        [req.user.id, field_id, top.id, top.score, top.reasons.join('; ')]
      );
    }
    res.json(results);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.get('/recommendations', authMiddleware, async (req, res) => {
  try {
    const recs = await db.all(`
      SELECT r.*, c.name as crop_name, f.field_name
      FROM recommendations r
      JOIN crops c ON c.id=r.crop_id
      LEFT JOIN fields f ON f.id=r.field_id
      WHERE r.user_id=? ORDER BY r.created_at DESC LIMIT 20`, [req.user.id]);
    res.json(recs);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

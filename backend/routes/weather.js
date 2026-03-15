const express = require('express');
const router  = express.Router();
const { db }  = require('../db/init');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

router.get('/alerts', authMiddleware, async (req, res) => {
  try {
    const alerts = await db.all('SELECT * FROM weather_alerts ORDER BY created_at DESC');
    const current = {
      temp: 34, humidity: 68, wind_kmh: 12, condition: 'Partly Cloudy',
      forecast: [
        { day: 'Today', temp: 34, rain: 0,  condition: 'Sunny'   },
        { day: 'Mon',   temp: 31, rain: 8,  condition: 'Cloudy'  },
        { day: 'Tue',   temp: 28, rain: 18, condition: 'Rainy'   },
        { day: 'Wed',   temp: 27, rain: 22, condition: 'Rainy'   },
        { day: 'Thu',   temp: 30, rain: 4,  condition: 'Cloudy'  },
        { day: 'Fri',   temp: 33, rain: 0,  condition: 'Sunny'   },
        { day: 'Sat',   temp: 35, rain: 0,  condition: 'Sunny'   }
      ]
    };
    res.json({ current, alerts });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/alerts', adminMiddleware, async (req, res) => {
  try {
    const { title, message, severity, district, valid_until } = req.body;
    if (!title || !message) return res.status(400).json({ error: 'Title and message required' });
    const r = await db.run(
      `INSERT INTO weather_alerts (title,message,severity,district,valid_until) VALUES (?,?,?,?,?)`,
      [title, message, severity||'info', district||null, valid_until||null]
    );
    res.json({ id: r.lastInsertRowid, message: 'Alert created' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.delete('/alerts/:id', adminMiddleware, async (req, res) => {
  try {
    await db.run('DELETE FROM weather_alerts WHERE id=?', [req.params.id]);
    res.json({ message: 'Alert deleted' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

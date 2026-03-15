const express = require('express');
const router  = express.Router();
const { db }  = require('../db/init');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

router.get('/', authMiddleware, async (req, res) => {
  try {
    res.json(await db.all('SELECT * FROM market_prices ORDER BY crop_name'));
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', adminMiddleware, async (req, res) => {
  try {
    const { msp, market_price, price_change, demand, best_mandi } = req.body;
    await db.run(
      `UPDATE market_prices SET msp=?,market_price=?,price_change=?,demand=?,best_mandi=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`,
      [msp, market_price, price_change, demand, best_mandi, req.params.id]
    );
    res.json({ message: 'Price updated' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

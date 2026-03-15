const express = require('express');
const router  = express.Router();
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const { db }  = require('../db/init');
const { authMiddleware } = require('../middleware/auth');

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone, village, district, land_acres } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ error: 'Name, email and password are required' });
    const existing = await db.get('SELECT id FROM users WHERE email=?', [email]);
    if (existing) return res.status(400).json({ error: 'Email already registered' });
    const hash = bcrypt.hashSync(password, 10);
    const r = await db.run(
      `INSERT INTO users (name,email,password,phone,village,district,land_acres) VALUES (?,?,?,?,?,?,?)`,
      [name, email, hash, phone||null, village||null, district||null, land_acres||0]
    );
    const token = jwt.sign(
      { id: r.lastInsertRowid, email, role: 'farmer' },
      process.env.JWT_SECRET, { expiresIn: '7d' }
    );
    res.json({ token, user: { id: r.lastInsertRowid, name, email, role: 'farmer' } });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    const user = await db.get('SELECT * FROM users WHERE email=?', [email]);
    if (!user || !bcrypt.compareSync(password, user.password))
      return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET, { expiresIn: '7d' }
    );
    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, district: user.district } });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.get('/me', authMiddleware, async (req, res) => {
  try {
    const user = await db.get(
      'SELECT id,name,email,role,phone,village,district,state,land_acres,created_at FROM users WHERE id=?',
      [req.user.id]
    );
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch(e) { res.status(500).json({ error: e.message }); }
});

router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { name, phone, village, district, land_acres } = req.body;
    await db.run(
      `UPDATE users SET name=?,phone=?,village=?,district=?,land_acres=? WHERE id=?`,
      [name, phone, village, district, land_acres, req.user.id]
    );
    res.json({ message: 'Profile updated successfully' });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

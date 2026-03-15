require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');
const { initDB } = require('./db/init');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth',    require('./routes/auth'));
app.use('/api/fields',  require('./routes/fields'));
app.use('/api/crops',   require('./routes/crops'));
app.use('/api/weather', require('./routes/weather'));
app.use('/api/market',  require('./routes/market'));
app.use('/api/admin',   require('./routes/admin'));

app.use(express.static(path.join(__dirname, '../frontend')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

const PORT = process.env.PORT || 3000;

initDB().then(() => {
  app.listen(PORT, () => {
    console.log('\n🌱 FarmIQ running at http://localhost:' + PORT);
    console.log('   Admin login: admin@farmiq.com / admin123\n');
  });
}).catch(err => {
  console.error('DB init failed:', err);
  process.exit(1);
});

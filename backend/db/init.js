const sqlite3 = require('sqlite3').verbose();
const path    = require('path');
const bcrypt  = require('bcryptjs');

const raw = new sqlite3.Database(path.join(__dirname, 'farmiq.db'));

const db = {
  run(sql, p = []) {
    return new Promise((res, rej) =>
      raw.run(sql, p, function(e) { e ? rej(e) : res({ lastInsertRowid: this.lastID }); })
    );
  },
  get(sql, p = []) {
    return new Promise((res, rej) =>
      raw.get(sql, p, (e, row) => e ? rej(e) : res(row || null))
    );
  },
  all(sql, p = []) {
    return new Promise((res, rej) =>
      raw.all(sql, p, (e, rows) => e ? rej(e) : res(rows || []))
    );
  },
  exec(sql) {
    return new Promise((res, rej) =>
      raw.exec(sql, e => e ? rej(e) : res())
    );
  }
};

async function initDB() {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL, role TEXT DEFAULT 'farmer',
      phone TEXT, village TEXT, district TEXT,
      state TEXT DEFAULT 'Maharashtra', land_acres REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS fields (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL, field_name TEXT NOT NULL,
      area_acres REAL NOT NULL, soil_type TEXT,
      irrigation TEXT, current_crop TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS soil_data (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      field_id INTEGER NOT NULL,
      ph REAL, nitrogen REAL, phosphorus REAL,
      potassium REAL, organic_matter REAL, moisture REAL,
      recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS crops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, season TEXT, duration_days TEXT,
      water_need TEXT, min_temp REAL, max_temp REAL,
      min_ph REAL, max_ph REAL, min_rainfall REAL, max_rainfall REAL,
      avg_yield TEXT, input_cost TEXT, description TEXT
    );
    CREATE TABLE IF NOT EXISTS market_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      crop_name TEXT NOT NULL, msp REAL, market_price REAL,
      price_change REAL, demand TEXT, best_mandi TEXT,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS weather_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL, message TEXT NOT NULL,
      severity TEXT DEFAULT 'info', district TEXT,
      valid_until DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL, field_id INTEGER, crop_id INTEGER,
      score REAL, reason TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const cc = await db.get('SELECT COUNT(*) as c FROM crops');
  if (cc.c === 0) {
    const crops = [
      ['Soybean', 'Kharif','90-110', '450-500 mm',20,38,6.0,7.5,600, 1000,'18-22 qtl/acre','Rs.8,500/acre', 'High protein legume, ideal for Vidarbha'],
      ['Cotton',  'Kharif','160-180','700-800 mm',21,40,6.0,8.0,700, 1200,'8-12 qtl/acre', 'Rs.14,000/acre','Cash crop, high demand, pest management needed'],
      ['Tur Dal', 'Kharif','150-170','400-450 mm',18,38,6.0,7.5,500, 900, '6-10 qtl/acre', 'Rs.7,000/acre', 'Drought tolerant pulse, good MSP support'],
      ['Moong',   'Kharif','55-70',  '300-350 mm',20,38,6.0,7.5,400, 800, '4-6 qtl/acre',  'Rs.6,500/acre', 'Short duration, ideal for mixed cropping'],
      ['Wheat',   'Rabi',  '120-140','400-450 mm',10,25,6.0,7.5,300, 600, '15-20 qtl/acre','Rs.9,000/acre', 'Staple cereal, requires cool temperature'],
      ['Jowar',   'Kharif','100-120','350-400 mm',20,40,5.5,8.0,400, 800, '10-14 qtl/acre','Rs.5,500/acre', 'Drought resistant, dry land farming'],
      ['Onion',   'Rabi',  '100-120','350-400 mm',13,30,6.0,7.5,400, 700, '80-120 qtl/acre','Rs.12,000/acre','High value vegetable, good export demand'],
      ['Chickpea','Rabi',  '90-110', '250-300 mm',8, 30,6.0,9.0,250, 500, '8-12 qtl/acre', 'Rs.6,000/acre', 'Winter pulse, excellent protein source'],
    ];
    for (const c of crops)
      await db.run(`INSERT INTO crops (name,season,duration_days,water_need,min_temp,max_temp,min_ph,max_ph,min_rainfall,max_rainfall,avg_yield,input_cost,description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`, c);
  }

  const mc = await db.get('SELECT COUNT(*) as c FROM market_prices');
  if (mc.c === 0) {
    const prices = [
      ['Soybean', 4892,5100, 120, 'High',   'Yavatmal'],
      ['Cotton',  7121,7400, 280, 'High',   'Akola'],
      ['Tur Dal', 7000,6800,-200, 'Medium', 'Nagpur'],
      ['Moong',   8558,7200,  50, 'Medium', 'Amravati'],
      ['Wheat',   2275,2400,  30, 'High',   'Wardha'],
      ['Jowar',   3180,2950, -80, 'Low',    'Wardha'],
      ['Onion',      0,1800, 200, 'High',   'Lasalgaon'],
      ['Chickpea',5440,5600,  90, 'Medium', 'Nagpur'],
    ];
    for (const p of prices)
      await db.run(`INSERT INTO market_prices (crop_name,msp,market_price,price_change,demand,best_mandi) VALUES (?,?,?,?,?,?)`, p);
  }

  const wa = await db.get('SELECT COUNT(*) as c FROM weather_alerts');
  if (wa.c === 0) {
    const alerts = [
      ['Pest Risk - Bollworm',         'High humidity raises bollworm risk in cotton. Apply chlorpyriphos 20 EC before Tuesday.','critical','Yavatmal',    '2026-04-20'],
      ['Heavy Rainfall Expected',      '18-22mm rainfall Tue-Wed. Avoid sowing. Ensure drainage. Delay pesticide spraying.',    'warning', 'Vidarbha',    '2026-04-19'],
      ['Nitrogen Deficiency Alert',    'Low nitrogen in Zone B. Apply urea 50 kg/acre before next sowing.',                    'warning', 'All Districts','2026-04-25'],
      ['Sowing Window Open - Soybean', 'Ideal conditions for soybean. Use JS-335 variety. 5-7 day window open.',               'success', 'Vidarbha',    '2026-04-22'],
      ['Cotton Price Rising',          'Cotton up Rs.280 at Akola mandi. Consider selling before monsoon disruptions.',        'info',    'All Districts','2026-04-18'],
    ];
    for (const a of alerts)
      await db.run(`INSERT INTO weather_alerts (title,message,severity,district,valid_until) VALUES (?,?,?,?,?)`, a);
  }

  const admin = await db.get("SELECT id FROM users WHERE email='admin@farmiq.com'");
  if (!admin) {
    const hash = bcrypt.hashSync('admin123', 10);
    await db.run(
      `INSERT INTO users (name,email,password,role,phone,village,district) VALUES (?,?,?,?,?,?,?)`,
      ['Admin FarmIQ','admin@farmiq.com',hash,'admin','9999999999','Yavatmal','Yavatmal']
    );
  }
  console.log('Database ready.');
}

module.exports = { db, initDB };

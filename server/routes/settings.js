const express = require('express');
const router = express.Router();
const db = require('../db');

/**
 * GET /api/settings - 获取所有设置
 */
router.get('/', (req, res) => {
  try {
    const settings = db.prepare('SELECT setting_key, setting_value FROM reading_settings').all();
    // 转换为 key-value 对象
    const obj = {};
    settings.forEach(s => { obj[s.setting_key] = s.setting_value; });
    res.json({ code: 0, data: obj, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * PUT /api/settings - 批量更新设置
 * body: { theme: 'dark', fontSize: '18', ... }
 */
router.put('/', (req, res) => {
  try {
    const upsert = db.prepare(`
      INSERT INTO reading_settings (user_id, setting_key, setting_value)
      VALUES (1, ?, ?)
      ON CONFLICT(user_id, setting_key) DO UPDATE SET setting_value = excluded.setting_value
    `);

    const batch = db.transaction((items) => {
      for (const [key, value] of Object.entries(items)) {
        upsert.run(key, String(value));
      }
    });

    batch(req.body);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

module.exports = router;

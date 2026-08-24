const express = require('express');
const router = express.Router();
const db = require('../db');

/**
 * GET /api/folders?category_id= - 获取文件夹列表
 */
router.get('/', (req, res) => {
  try {
    const { category_id } = req.query;
    let sql = 'SELECT f.*, COUNT(b.id) as book_count FROM folders f LEFT JOIN books b ON b.folder_id = f.id';
    const params = [];

    if (category_id) {
      sql += ' WHERE f.category_id = ?';
      params.push(parseInt(category_id));
    }

    sql += ' GROUP BY f.id ORDER BY f.created_at DESC';
    const folders = db.prepare(sql).all(...params);

    res.json({ code: 0, data: folders, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/folders - 创建文件夹
 */
router.post('/', (req, res) => {
  try {
    const { name, category_id } = req.body;
    if (!name) return res.json({ code: -1, data: null, message: '文件夹名称不能为空' });

    const result = db.prepare(
      'INSERT INTO folders (name, category_id) VALUES (?, ?)'
    ).run(name, category_id || null);

    res.json({ code: 0, data: { id: result.lastInsertRowid }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/folders/:id - 获取文件夹详情（含内部书籍列表）
 */
router.get('/:id', (req, res) => {
  try {
    const folder = db.prepare('SELECT * FROM folders WHERE id = ?').get(req.params.id);
    if (!folder) return res.json({ code: -1, data: null, message: '文件夹不存在' });

    const books = db.prepare(
      'SELECT * FROM books WHERE folder_id = ? ORDER BY title'
    ).all(req.params.id);

    res.json({ code: 0, data: { ...folder, books }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * DELETE /api/folders/:id - 删除文件夹
 */
router.delete('/:id', (req, res) => {
  try {
    // 将该文件夹下的书籍 folder_id 置空
    db.prepare('UPDATE books SET folder_id = NULL WHERE folder_id = ?').run(req.params.id);
    db.prepare('DELETE FROM folders WHERE id = ?').run(req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

module.exports = router;

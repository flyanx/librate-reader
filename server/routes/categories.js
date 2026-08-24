const express = require('express');
const router = express.Router();
const db = require('../db');

/**
 * GET /api/categories - 获取所有分类
 */
router.get('/', (req, res) => {
  try {
    const categories = db.prepare(`
      SELECT c.*, COUNT(b.id) as book_count
      FROM categories c
      LEFT JOIN books b ON b.category_id = c.id
      GROUP BY c.id
      ORDER BY c.sort_order ASC, c.id ASC
    `).all();
    res.json({ code: 0, data: categories, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/categories - 创建分类
 */
router.post('/', (req, res) => {
  try {
    const { name, sort_order, is_default } = req.body;
    if (!name) return res.json({ code: -1, data: null, message: '分类名称不能为空' });

    const result = db.prepare(
      'INSERT INTO categories (name, sort_order, is_default) VALUES (?, ?, ?)'
    ).run(name, sort_order || 0, is_default ? 1 : 0);

    res.json({ code: 0, data: { id: result.lastInsertRowid }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * PUT /api/categories/:id - 更新分类
 */
router.put('/:id', (req, res) => {
  try {
    const { name, sort_order } = req.body;
    db.prepare(
      'UPDATE categories SET name = COALESCE(?, name), sort_order = COALESCE(?, sort_order) WHERE id = ?'
    ).run(name, sort_order, req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * DELETE /api/categories/:id - 删除分类
 * 删除分类后，该分类下的书籍 category_id 置为默认分类
 */
router.delete('/:id', (req, res) => {
  try {
    const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
    if (!category) return res.json({ code: -1, data: null, message: '分类不存在' });
    if (category.is_default) return res.json({ code: -1, data: null, message: '不能删除默认分类' });

    // 将该分类下的书籍移到默认分类
    const defaultCat = db.prepare('SELECT id FROM categories WHERE is_default = 1').get();
    db.prepare('UPDATE books SET category_id = ? WHERE category_id = ?').run(defaultCat.id, req.params.id);

    // 删除该分类下的文件夹
    db.prepare('DELETE FROM folders WHERE category_id = ?').run(req.params.id);

    // 删除分类
    db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);

    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

module.exports = router;

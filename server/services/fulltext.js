const db = require('../db');
const path = require('path');
const fs = require('fs');

// 初始化 FTS5 虚拟表（使用 unicode61 分词器，支持中文）
function initFTS() {
  try {
    db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS book_content USING fts5(
        book_id UNINDEXED,
        chapter_title,
        content,
        tokenize='unicode61 remove_diacritics 2'
      );
      CREATE TABLE IF NOT EXISTS fts_indexed (book_id INTEGER PRIMARY KEY, indexed_at TEXT);
    `);
  } catch (e) {
    console.error('[FTS] 初始化失败:', e.message);
  }
}

/** 提取 TXT 纯文本 */
function extractTxt(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf-8').slice(0, 50000); // 限制前5万字
  } catch (e) { return ''; }
}

/** 提取 EPUB 纯文本（使用已安装的 jszip） */
function extractEpub(filePath) {
  try {
    const JSZip = require('jszip');
    const data = fs.readFileSync(filePath);
    const zip = new JSZip(data);
    let text = '';
    const entries = Object.keys(zip.files);
    for (const entryName of entries) {
      if (entryName.match(/\.(xhtml|html|htm)$/i)) {
        const content = zip.file(entryName).asText();
        // 简单去标签
        text += content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        if (text.length > 50000) break;
      }
    }
    return text.slice(0, 50000);
  } catch (e) { return ''; }
}

/** 为单本书建立全文索引 */
function indexBook(bookId, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  let text = '';
  if (ext === '.txt') text = extractTxt(filePath);
  else if (ext === '.epub') text = extractEpub(filePath);
  else return; // PDF/MOBI 暂不支持

  if (!text.trim()) return;

  try {
    // 删除旧索引
    db.prepare('DELETE FROM book_content WHERE book_id = ?').run(bookId);
    // 分段插入（每段约1000字）
    const chunks = text.match(/[\s\S]{1,1000}/g) || [];
    const insert = db.prepare('INSERT INTO book_content (book_id, chapter_title, content) VALUES (?, ?, ?)');
    for (const chunk of chunks.slice(0, 100)) { // 最多100段
      insert.run(bookId, '', chunk);
    }
    // 记录已索引
    db.prepare('INSERT OR REPLACE INTO fts_indexed (book_id, indexed_at) VALUES (?, datetime("now","localtime"))').run(bookId);
  } catch (e) {
    console.error('[FTS] 索引失败:', bookId, e.message);
  }
}

/** 搜索全文 */
function search(q, limit = 20) {
  if (!q || q.trim().length < 2) return [];
  try {
    // 对用户输入做转义，防止 FTS5 特殊字符导致语法错误
    const safeQuery = q.trim().replace(/["'*]/g, ' ').trim();
    if (!safeQuery) return [];
    // 使用 FTS5 的 MATCH 语法，snippet 取 content 列（列索引 2）
    const rows = db.prepare(`
      SELECT bc.book_id, b.title as book_title, bc.content,
        snippet(book_content, 2, '<mark>', '</mark>', '...', 32) as snippet
      FROM book_content bc
      LEFT JOIN books b ON bc.book_id = b.id
      WHERE book_content MATCH ?
      LIMIT ?
    `).all(safeQuery, limit);
    return rows;
  } catch (e) {
    console.error('[FTS] 搜索失败:', e.message);
    return [];
  }
}

/** 获取已索引书籍数量 */
function getIndexedCount() {
  try {
    return db.prepare('SELECT COUNT(*) as count FROM fts_indexed').get().count;
  } catch (e) { return 0; }
}

/** 重建所有索引 */
function rebuildAll() {
  try {
    db.exec('DELETE FROM book_content; DELETE FROM fts_indexed;');
    const books = db.prepare('SELECT id, file_path FROM books').all();
    for (const book of books) {
      indexBook(book.id, book.file_path);
    }
    return { success: true, indexed: books.length };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

module.exports = { initFTS, indexBook, search, getIndexedCount, rebuildAll };

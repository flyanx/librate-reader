const express = require('express');
const router = express.Router();
const db = require('../db');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const fileScanner = require('../services/fileScanner');
const epubParser = require('../services/epubParser');
const pdfParser = require('../services/pdfParser');
const coverCache = require('../services/coverCache');
const config = require('../config');

// 豆瓣图床代理请求统一头（避免防盗链）
const DOUBAN_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Referer': 'https://book.douban.com/'
};

/**
 * 统一的封面原图 loader：不同来源都汇总到这里，返回原始图片 buffer
 * 优先级：本地 cover_path -> 本地 cover_url -> 外链 cover_url -> EPUB 内嵌
 * 无法取得时返回 null（由上层决定回退到 SVG 占位图）
 */
async function loadCoverSourceBuffer(book) {
  // 1. 本地下载的封面文件
  if (book.cover_path) {
    const localPath = path.join(config.BOOKS_DIR, '..', book.cover_path.replace(/^\//, ''));
    if (fs.existsSync(localPath)) return fs.readFileSync(localPath);
  }
  // 2. cover_url 为本地路径
  if (book.cover_url && book.cover_url.startsWith('/')) {
    const localPath = path.join(config.BOOKS_DIR, '..', book.cover_url.replace(/^\//, ''));
    if (fs.existsSync(localPath)) return fs.readFileSync(localPath);
  }
  // 3. cover_url 为外链（含豆瓣）
  if (book.cover_url && /^https?:\/\//i.test(book.cover_url)) {
    const isDouban = book.cover_url.includes('doubanio') || book.cover_url.includes('douban');
    try {
      const axiosRes = await axios.get(book.cover_url, {
        responseType: 'arraybuffer',
        timeout: 8000,
        headers: isDouban ? DOUBAN_HEADERS : { 'User-Agent': DOUBAN_HEADERS['User-Agent'] }
      });
      return Buffer.from(axiosRes.data);
    } catch (e) {
      // 外链获取失败走下一个 fallback
    }
  }
  // 4. EPUB 内嵌封面
  const ext = path.extname(book.file_path || '').toLowerCase();
  if (ext === '.epub') {
    try {
      const c = await epubParser.getCover(book.file_path);
      if (c && c.data) return c.data;
    } catch (e) {
      // 忽略，下面返 null
    }
  }
  return null;
}

/** 封面缓存已迁移到 services/coverCache.js（磁盘持久化 + WebP 压缩） */

/**
 * GET /api/books - 获取书籍列表
 * ?search=&category=&page=&limit=
 */
router.get('/', (req, res) => {
  try {
    const { search, category, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    let where = 'WHERE 1=1';
    const params = [];

    if (search) {
      where += ' AND (title LIKE ? OR author LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    if (category) {
      where += ' AND category_id = ?';
      params.push(parseInt(category));
    }

    const total = db.prepare(`SELECT COUNT(*) as count FROM books ${where}`).get(...params).count;
    // 列表接口只返回展示层需要的字段，避免 description/last_cfi 等大字段把外网耗尽
    const books = db.prepare(
      `SELECT b.id, b.title, b.author, b.isbn, b.file_path, b.cover_url, b.cover_path,
              b.rating, b.category_id, b.folder_id, b.progress, b.last_read, b.created_at,
              c.name as category_name, f.name as folder_name
       FROM books b
       LEFT JOIN categories c ON b.category_id = c.id
       LEFT JOIN folders f ON b.folder_id = f.id
       ${where} ORDER BY b.last_read IS NULL, b.last_read DESC, b.created_at DESC LIMIT ? OFFSET ?`
    ).all(...params, parseInt(limit), offset);

    res.json({ code: 0, data: { list: books, total, page: parseInt(page), limit: parseInt(limit) }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

// ==================== 收藏夹与推荐（必须在 /:id 参数路由之前） ====================

/** GET /api/books/favorites - 获取收藏夹书籍列表 */
router.get('/favorites', (req, res) => {
  try {
    const books = db.prepare(
      `SELECT b.* FROM books b INNER JOIN favorites f ON b.id = f.book_id ORDER BY f.created_at DESC`
    ).all();
    res.json({ code: 0, data: books, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/** POST /api/books/:id/favorite - 添加到收藏夹 */
router.post('/:id/favorite', (req, res) => {
  try {
    db.prepare('INSERT OR IGNORE INTO favorites (book_id) VALUES (?)').run(req.params.id);
    res.json({ code: 0, data: null, message: '已收藏' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/** DELETE /api/books/:id/favorite - 从收藏夹移除 */
router.delete('/:id/favorite', (req, res) => {
  try {
    db.prepare('DELETE FROM favorites WHERE book_id = ?').run(req.params.id);
    res.json({ code: 0, data: null, message: '已取消收藏' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/** GET /api/books/random - 随机推荐书籍 */
router.get('/random', (req, res) => {
  try {
    let sql = 'SELECT b.*, c.name as category_name FROM books b LEFT JOIN categories c ON b.category_id = c.id WHERE 1=1';
    const params = [];
    if (req.query.category_id) {
      sql += ' AND b.category_id = ?';
      params.push(parseInt(req.query.category_id));
    }
    sql += ' AND (b.progress IS NULL OR b.progress < 100)';
    sql += ' ORDER BY RANDOM() LIMIT ?';
    params.push(parseInt(req.query.count) || 6);
    const books = db.prepare(sql).all(...params);
    res.json({ code: 0, data: books, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/books/:id - 获取单本书详情
 */
router.get('/:id', (req, res) => {
  try {
    const book = db.prepare(
      `SELECT b.*, c.name as category_name, f.name as folder_name
       FROM books b
       LEFT JOIN categories c ON b.category_id = c.id
       LEFT JOIN folders f ON b.folder_id = f.id
       WHERE b.id = ?`
    ).get(req.params.id);

    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });

    // 书签和笔记数量
    book.bookmark_count = db.prepare('SELECT COUNT(*) as count FROM bookmarks WHERE book_id = ?').get(req.params.id).count;
    book.note_count = db.prepare('SELECT COUNT(*) as count FROM notes WHERE book_id = ?').get(req.params.id).count;

    // 动态计算 file_url：基于 /book-serve/ 动态路由（支持中文/特殊字符）
    if (book.file_path) {
      const booksDir = config.BOOKS_DIR.replace(/[\/\\]$/, '');
      const normalizedFilePath = path.resolve(book.file_path);
      const normalizedBooksDir = path.resolve(booksDir);
      if (normalizedFilePath.startsWith(normalizedBooksDir)) {
        const relative = normalizedFilePath.slice(normalizedBooksDir.length).replace(/^[\/\\]/, '');
        book.file_url = '/book-serve/' + relative.split(/[\/\\]/).map(seg => encodeURIComponent(seg)).join('/');
      } else {
        // 文件不在 BOOKS_DIR 下，回退到 API 代理
        book.file_url = `/api/books/${book.id}/file`;
      }
    }

    res.json({ code: 0, data: book, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/books/:id/file - 代理访问书籍文件
 * 统一通过此 API 访问文件，避免 express.static 处理中文/特殊字符路径的问题
 */
router.get('/:id/file', (req, res) => {
  try {
    const book = db.prepare('SELECT file_path FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.status(404).send('书籍不存在');
    if (!fs.existsSync(book.file_path)) return res.status(404).send('文件不存在');

    const ext = path.extname(book.file_path).toLowerCase();
    const mimeMap = {
      '.epub': 'application/epub+zip',
      '.pdf': 'application/pdf',
      '.txt': 'text/plain; charset=utf-8',
      '.mobi': 'application/x-mobipocket-ebook',
      '.azw3': 'application/x-mobipocket-ebook',
      '.cbz': 'application/x-cbz',
      '.cbr': 'application/x-cbr',
    };
    const stat = fs.statSync(book.file_path);
    res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    fs.createReadStream(book.file_path).pipe(res);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

/**
 * GET /api/books/:id/cover - 获取书籍封面
 *
 * 统一走磁盘缓存：首次提取 -> sharp 压缩为 400x600 WebP -> 写入 cache/covers/<id>.webp
 * 后续请求直接 sendFile，依靠 express 内置 ETag/Last-Modified 命中 304
 * PDF 由前端自行渲染，无封面时回退 SVG 占位图
 */
router.get('/:id/cover', async (req, res) => {
  try {
    const book = db.prepare('SELECT id, title, author, file_path, cover_url, cover_path FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.status(404).send('Not found');

    // PDF 交给前端 pdfjs 渲染第一页作封面
    const ext = path.extname(book.file_path || '').toLowerCase();
    if (ext === '.pdf') {
      return res.status(404).send('PDF cover handled by frontend');
    }

    // 1. 磁盘缓存命中：直接 sendFile（express 自动处理 ETag/304）
    if (coverCache.has(book.id)) {
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      return res.sendFile(coverCache.cachePathFor(book.id));
    }

    // 2. 缓存未命中：开启 in-flight 去重的生成流程
    const cachedPath = await coverCache.getOrGenerate(book.id, () => loadCoverSourceBuffer(book));
    if (cachedPath) {
      res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
      return res.sendFile(cachedPath);
    }

    // 3. 实在拿不到：返回 SVG 占位（不写磁盘，避免下次伪命中）
    return sendDefaultCover(res, book);
  } catch (err) {
    console.error('[Librate] 提取封面失败:', err.message);
    const book = db.prepare('SELECT title, author FROM books WHERE id = ?').get(req.params.id);
    sendDefaultCover(res, book);
  }
});

/**
 * 返回 SVG 格式的默认封面占位图
 * @param {object} res - Express response 对象
 * @param {object} book - 书籍信息 { title, author }
 */
function sendDefaultCover(res, book) {
  const title = (book?.title || '未知书名').slice(0, 20);
  const author = (book?.author || '').slice(0, 20);
  // 使用 SVG 生成简洁的占位封面
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#6366f1"/>
      <stop offset="100%" style="stop-color:#8b5cf6"/>
    </linearGradient>
  </defs>
  <rect width="300" height="400" fill="url(#g)"/>
  <text x="150" y="180" text-anchor="middle" fill="white" font-size="18" font-family="sans-serif" font-weight="bold">${escapeXml(title)}</text>
  <text x="150" y="220" text-anchor="middle" fill="rgba(255,255,255,0.6)" font-size="12" font-family="sans-serif">${escapeXml(author)}</text>
</svg>`;
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'no-cache');
  res.send(svg);
}

/** XML 特殊字符转义 */
function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * PUT /api/books/:id - 更新书籍信息
 */
router.put('/:id', (req, res) => {
  try {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });

    const { title, author, isbn, cover_url, description, rating, category_id, folder_id, progress } = req.body;
    db.prepare(`
      UPDATE books SET
        title = COALESCE(?, title),
        author = COALESCE(?, author),
        isbn = COALESCE(?, isbn),
        cover_url = COALESCE(?, cover_url),
        description = COALESCE(?, description),
        rating = COALESCE(?, rating),
        category_id = COALESCE(?, category_id),
        folder_id = COALESCE(?, folder_id),
        progress = COALESCE(?, progress),
        updated_at = datetime('now', 'localtime')
      WHERE id = ?
    `).run(title, author, isbn, cover_url, description, rating, category_id, folder_id, progress, req.params.id);

    // 若 cover_url 发生变化，失效封面磁盘缓存（下次请求自动重建）
    if (typeof cover_url !== 'undefined' && cover_url !== book.cover_url) {
      coverCache.invalidate(req.params.id);
    }

    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * DELETE /api/books/:id - 删除书籍
 */
router.delete('/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM books WHERE id = ?').run(req.params.id);
    // 同步清理封面磁盘缓存
    coverCache.invalidate(req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/books/scan - 扫描书籍目录并自动导入到数据库
 * 三级目录结构：
 *   第一级文件夹 = 分类（如"人文历史"、"文学小说"）
 *   第二级文件夹 = 丛书/套书（在分类 Tab 下显示为文件夹卡片）
 *   第二级文件夹内的文件 = 归入对应丛书和分类
 *   第一级文件夹下的直接文件 = 归入该分类但不属于任何丛书
 *   根目录下的直接文件 = 归入默认分类
 * 快速模式：用文件路径去重，不计算 MD5，不解析 EPUB 元数据
 */
router.post('/scan', async (req, res) => {
  try {
    const { path: scanPath } = req.body;
    const scanDir = scanPath || config.BOOKS_DIR;

    if (!fs.existsSync(scanDir)) {
      return res.json({ code: -1, data: null, message: `目录不存在: ${scanDir}` });
    }

    // 用文件路径去重（不计算 MD5，避免超时）
    const existing = db.prepare('SELECT file_path FROM books').all();
    const existingPaths = new Set(existing.map(r => r.file_path));

    // 获取默认分类
    const defaultCat = db.prepare('SELECT id FROM categories WHERE is_default = 1').get();
    const defaultCategoryId = defaultCat ? defaultCat.id : null;

    // 预编译 SQL 语句
    const selectCat = db.prepare('SELECT id FROM categories WHERE name = ?');
    const insertCat = db.prepare('INSERT INTO categories (name, sort_order) VALUES (?, 0)');
    // 文件夹查询需同时匹配 name 和 category_id，避免不同分类下同名丛书冲突
    const selectFolder = db.prepare('SELECT id FROM folders WHERE name = ? AND category_id = ?');
    const insertFolder = db.prepare('INSERT INTO folders (name, category_id) VALUES (?, ?)');

    let imported = 0;
    let totalFiles = 0;

    // 事务批量插入，提升性能
    const doImport = db.transaction(() => {
      const insertBook = db.prepare(`
        INSERT INTO books (title, author, file_path, file_hash, category_id, folder_id)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      // 读取扫描根目录
      const rootEntries = fs.readdirSync(scanDir, { withFileTypes: true });

      // === 根目录下的直接文件 → 归入默认分类，无丛书 ===
      const rootFiles = rootEntries
        .filter(e => e.isFile())
        .map(e => path.join(scanDir, e.name))
        .filter(fp => config.SUPPORTED_EXTENSIONS.includes(path.extname(fp).toLowerCase()));

      totalFiles += rootFiles.length;
      for (const filePath of rootFiles) {
        if (existingPaths.has(filePath)) continue;
        const title = path.basename(filePath, path.extname(filePath));
        insertBook.run(title, '', filePath, '', defaultCategoryId, null);
        imported++;
      }

      // === 第一级文件夹 = 分类 ===
      const catDirs = rootEntries.filter(e => e.isDirectory() && !e.name.startsWith('.'));

      for (const catDir of catDirs) {
        // 创建或查找分类
        let cat = selectCat.get(catDir.name);
        if (!cat) {
          const result = insertCat.run(catDir.name);
          cat = { id: result.lastInsertRowid };
        }
        const categoryId = cat.id;

        const catPath = path.join(scanDir, catDir.name);
        const catEntries = fs.readdirSync(catPath, { withFileTypes: true });

        // === 第一级文件夹下的直接文件 → 归入分类，无丛书 ===
        const directFiles = catEntries
          .filter(e => e.isFile())
          .map(e => path.join(catPath, e.name))
          .filter(fp => config.SUPPORTED_EXTENSIONS.includes(path.extname(fp).toLowerCase()));

        totalFiles += directFiles.length;
        for (const filePath of directFiles) {
          if (existingPaths.has(filePath)) continue;
          const title = path.basename(filePath, path.extname(filePath));
          insertBook.run(title, '', filePath, '', categoryId, null);
          imported++;
        }

        // === 第二级文件夹 = 丛书 ===
        const seriesDirs = catEntries.filter(e => e.isDirectory() && !e.name.startsWith('.'));

        for (const seriesDir of seriesDirs) {
          // 创建或查找丛书文件夹，关联到当前分类
          let folder = selectFolder.get(seriesDir.name, categoryId);
          if (!folder) {
            const result = insertFolder.run(seriesDir.name, categoryId);
            folder = { id: result.lastInsertRowid };
          }
          const folderId = folder.id;

          // 递归扫描丛书目录内的所有文件
          const seriesPath = path.join(catPath, seriesDir.name);
          const seriesFiles = fileScanner.scanDirectory(seriesPath);

          totalFiles += seriesFiles.length;
          for (const file of seriesFiles) {
            if (existingPaths.has(file.filePath)) continue;
            const title = path.basename(file.fileName, file.ext);
            insertBook.run(title, '', file.filePath, '', categoryId, folderId);
            imported++;
          }
        }
      }
    });

    doImport();

    if (totalFiles === 0) {
      return res.json({ code: 0, data: { imported: 0, total: 0, message: '没有发现任何支持的书籍文件' }, message: 'ok' });
    }

    console.log(`[Librate] 扫描导入: 发现 ${totalFiles} 文件, 新增 ${imported} 本`);

    // 异步后台预热新增书籍的封面（不阻塞响应）
    if (imported > 0) {
      setImmediate(() => precacheCoversInBackground(`扫描后预热`).catch(() => {}));
    }

    res.json({
      code: 0,
      data: {
        imported,
        total: totalFiles,
        skipped: totalFiles - imported,
      },
      message: 'ok',
    });
  } catch (err) {
    console.error('[Librate] 扫描失败:', err);
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * 后台批量预热封面缓存（无阻塞版本，用于扫描完成、导入文件夹之后）
 * 只处理当前还没有磁盘缓存的书籍；PDF 直接跳过（由前端 pdfjs 出封面）
 * @param {string} reason 日志标签
 */
async function precacheCoversInBackground(reason = '后台预热') {
  try {
    const rows = db.prepare('SELECT id, title, file_path, cover_url, cover_path FROM books').all();
    const todo = rows.filter(b => {
      const ext = path.extname(b.file_path || '').toLowerCase();
      if (ext === '.pdf') return false;
      return !coverCache.has(b.id);
    });
    if (!todo.length) return { total: 0, generated: 0, skipped: 0, failed: 0 };

    console.log(`[Librate] 封面预热开始 (${reason}): 待处理 ${todo.length} 本`);
    const stat = await coverCache.precacheAll(todo, loadCoverSourceBuffer, { concurrency: 4 });
    console.log(`[Librate] 封面预热完成 (${reason}): 生成 ${stat.generated}, 跳过 ${stat.skipped}, 失败 ${stat.failed}`);
    return stat;
  } catch (err) {
    console.error('[Librate] 封面预热异常:', err.message);
    return { total: 0, generated: 0, skipped: 0, failed: 0, error: err.message };
  }
}

/**
 * POST /api/books/precache-covers - 手动重建/预热封面缓存
 * body: { force?: boolean } force=true 时先删除所有已有缓存再全量重建
 * 同步返回结果，用户可以看到统计
 */
router.post('/precache-covers', async (req, res) => {
  try {
    const force = req.body && req.body.force === true;
    const rows = db.prepare('SELECT id, title, file_path, cover_url, cover_path FROM books').all();
    const todo = rows.filter(b => path.extname(b.file_path || '').toLowerCase() !== '.pdf');

    if (force) {
      for (const b of todo) coverCache.invalidate(b.id);
    }

    console.log(`[Librate] 手动预热封面 (force=${force}): 目标 ${todo.length} 本`);
    const stat = await coverCache.precacheAll(todo, loadCoverSourceBuffer, { concurrency: 4 });
    console.log(`[Librate] 手动预热完成: 生成 ${stat.generated}, 跳过 ${stat.skipped}, 失败 ${stat.failed}`);
    res.json({ code: 0, data: stat, message: 'ok' });
  } catch (err) {
    console.error('[Librate] 手动预热失败:', err);
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/books/migrate-paths - 修复数据库中的文件路径
 * 用于跨平台部署（如 Windows → Docker/Linux）时，将旧路径迁移到当前 BOOKS_DIR
 * 策略：用文件名在 BOOKS_DIR 中递归查找匹配文件，找到则更新 file_path
 */
router.post('/migrate-paths', async (req, res) => {
  try {
    const books = db.prepare('SELECT id, title, file_path FROM books').all();
    const booksDir = config.BOOKS_DIR;
    let fixed = 0;
    let alreadyOk = 0;
    let notFound = 0;
    const notFoundBooks = [];

    // 构建 BOOKS_DIR 下所有文件的索引（fileName → fullPath）
    const fileIndex = new Map();
    function indexDir(dir) {
      try {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            indexDir(fullPath);
          } else if (entry.isFile()) {
            fileIndex.set(entry.name.toLowerCase(), fullPath);
          }
        }
      } catch (e) { /* 忽略权限错误 */ }
    }
    indexDir(booksDir);
    console.log(`[Librate] 路径迁移: 索引了 ${fileIndex.size} 个文件`);

    const updateStmt = db.prepare('UPDATE books SET file_path = ? WHERE id = ?');

    for (const book of books) {
      if (!book.file_path) { notFound++; notFoundBooks.push({ id: book.id, title: book.title, reason: '无文件路径' }); continue; }

      // 检查当前路径是否有效
      if (fs.existsSync(book.file_path)) {
        alreadyOk++;
        continue;
      }

      // 路径无效，用文件名查找匹配
      const fileName = path.basename(book.file_path).toLowerCase();
      const matchedPath = fileIndex.get(fileName);

      if (matchedPath) {
        updateStmt.run(matchedPath, book.id);
        fixed++;
        console.log(`[Librate] 路径迁移: ${book.title} → ${matchedPath}`);
      } else {
        notFound++;
        notFoundBooks.push({ id: book.id, title: book.title, oldPath: book.file_path, reason: '未找到匹配文件' });
      }
    }

    console.log(`[Librate] 路径迁移完成: 修复 ${fixed}, 正常 ${alreadyOk}, 未找到 ${notFound}`);
    res.json({
      code: 0,
      data: { fixed, alreadyOk, notFound, notFoundBooks: notFoundBooks.slice(0, 20) },
      message: `修复 ${fixed} 本, 正常 ${alreadyOk} 本, 未找到 ${notFound} 本`,
    });
  } catch (err) {
    console.error('[Librate] 路径迁移失败:', err);
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/books/import-folder - 导入文件夹
 * 接收 {path, category_name}，扫描后创建分类和书籍记录
 * 支持任意本地目录（包括 WebDAV / NFS / SMB 挂载路径）
 */
router.post('/import-folder', async (req, res) => {
  try {
    const { path: dir, category_name } = req.body;
    if (!dir) return res.json({ code: -1, data: null, message: '请指定目录路径' });

    // 安全校验：必须是绝对路径，且不能向上穿越根目录
    const normalizedDir = path.resolve(dir);
    const forbidden = ['/etc', '/proc', '/sys', '/boot', '/dev', '/root', '/usr', '/bin', '/sbin', '/lib', '/run'];
    if (forbidden.some(p => normalizedDir === p || normalizedDir.startsWith(p + '/'))) {
      return res.json({ code: -1, data: null, message: '路径不允许访问系统目录' });
    }

    if (!fs.existsSync(normalizedDir)) {
      return res.json({ code: -1, data: null, message: `目录不存在: ${normalizedDir}` });
    }

    // 创建分类
    let categoryId = null;
    if (category_name) {
      const existing = db.prepare('SELECT id FROM categories WHERE name = ?').get(category_name);
      if (existing) {
        categoryId = existing.id;
      } else {
        const result = db.prepare('INSERT INTO categories (name, sort_order) VALUES (?, 0)').run(category_name);
        categoryId = result.lastInsertRowid;
      }
    } else {
      const defaultCat = db.prepare('SELECT id FROM categories WHERE is_default = 1').get();
      if (!defaultCat) {
        // 默认分类不存在，创建一个
        const result = db.prepare("INSERT INTO categories (name, sort_order, is_default) VALUES ('未分类', 0, 1)").run();
        categoryId = result.lastInsertRowid;
      } else {
        categoryId = defaultCat.id;
      }
    }

    // 创建文件夹记录
    const folderName = path.basename(normalizedDir);
    const folderResult = db.prepare('INSERT INTO folders (name, category_id) VALUES (?, ?)').run(folderName, categoryId);
    const folderId = folderResult.lastInsertRowid;

    // 扫描文件（用路径去重，不计算 MD5）
    const existing = db.prepare('SELECT file_path FROM books').all();
    const existingPaths = new Set(existing.map(r => r.file_path));
    const newFiles = fileScanner.scanForNewFilesByPath(normalizedDir, existingPaths);

    // 导入书籍到数据库（快速模式：不解析 EPUB 元数据，避免超时）
    const insertMany = db.transaction((files) => {
      const insert = db.prepare(`
        INSERT INTO books (title, author, file_path, file_hash, category_id, folder_id)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const file of files) {
        const title = path.basename(file.fileName, file.ext);
        insert.run(title, '', file.filePath, '', categoryId, folderId);
      }
    });

    insertMany(newFiles);

    // 异步建立全文索引（不阻塞响应）
    setTimeout(() => {
      const { indexBook } = require('../services/fulltext');
      for (const file of newFiles) {
        const book = db.prepare('SELECT id FROM books WHERE file_path = ?').get(file.filePath);
        if (book) indexBook(book.id, file.filePath);
      }
    }, 100);

    res.json({
      code: 0,
      data: { imported: newFiles.length, failed: 0, total: newFiles.length },
      message: 'ok',
    });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/books/batch-update - 批量操作
 * 支持：移动分类、标记已读、删除
 */
router.post('/batch-update', (req, res) => {
  try {
    const { ids, action, category_id } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.json({ code: -1, data: null, message: '请选择书籍' });
    }

    const placeholders = ids.map(() => '?').join(',');
    let updated = 0;

    switch (action) {
      case 'move-category':
        if (!category_id) return res.json({ code: -1, data: null, message: '请指定目标分类' });
        updated = db.prepare(`UPDATE books SET category_id = ?, updated_at = datetime('now','localtime') WHERE id IN (${placeholders})`).run(category_id, ...ids).changes;
        break;

      case 'mark-read':
        updated = db.prepare(`UPDATE books SET progress = 100, updated_at = datetime('now','localtime') WHERE id IN (${placeholders})`).run(...ids).changes;
        break;

      case 'delete':
        updated = db.prepare(`DELETE FROM books WHERE id IN (${placeholders})`).run(...ids).changes;
        break;

      default:
        return res.json({ code: -1, data: null, message: '未知操作' });
    }

    res.json({ code: 0, data: { updated }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/books/:id/progress - 获取阅读进度
 */
router.get('/:id/progress', (req, res) => {
  try {
    const row = db.prepare('SELECT progress, last_cfi FROM books WHERE id = ?').get(req.params.id);
    res.json({ code: 0, data: { progress: row?.progress || 0, detail: row?.last_cfi || null }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/books/:id/progress - 保存阅读进度
 */
router.post('/:id/progress', (req, res) => {
  try {
    let { progress, detail } = req.body;
    // 如果 progress 是 0-1 范围的小数，转换为 0-100
    if (progress > 0 && progress <= 1) progress = Math.round(progress * 100);
    // detail（CFI / pdf://N / comic://N）非空时一并持久化到 last_cfi，
    // 为空则只更新进度，避免误清空已有阅读位置
    if (detail !== undefined && detail !== null && detail !== '') {
      db.prepare('UPDATE books SET progress = ?, last_cfi = ?, last_read = datetime("now","localtime"), updated_at = datetime("now","localtime") WHERE id = ?').run(progress || 0, String(detail), req.params.id);
    } else {
      db.prepare('UPDATE books SET progress = ?, last_read = datetime("now","localtime"), updated_at = datetime("now","localtime") WHERE id = ?').run(progress || 0, req.params.id);
    }
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/books/:id/bookmarks - 获取书签列表
 */
router.get('/:id/bookmarks', (req, res) => {
  try {
    const bookmarks = db.prepare('SELECT * FROM bookmarks WHERE book_id = ? ORDER BY created_at DESC').all(req.params.id);
    res.json({ code: 0, data: bookmarks, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/books/:id/bookmarks - 添加书签
 */
router.post('/:id/bookmarks', (req, res) => {
  try {
    const { chapterHref, chapterTitle, cfirange, elementCfi, progress } = req.body;
    const result = db.prepare('INSERT INTO bookmarks (book_id, chapter_href, chapter_title, cfirange, element_cfi, progress) VALUES (?, ?, ?, ?, ?, ?)').run(req.params.id, chapterHref || '', chapterTitle || '', cfirange || '', elementCfi || '', progress || 0);
    res.json({ code: 0, data: { id: result.lastInsertRowid }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * DELETE /api/books/:id/bookmarks/:bookmarkId - 删除书签
 */
router.delete('/:id/bookmarks/:bookmarkId', (req, res) => {
  try {
    db.prepare('DELETE FROM bookmarks WHERE id = ? AND book_id = ?').run(req.params.bookmarkId, req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/books/:id/notes - 获取笔记列表
 */
router.get('/:id/notes', (req, res) => {
  try {
    const notes = db.prepare('SELECT * FROM notes WHERE book_id = ? ORDER BY created_at DESC').all(req.params.id);
    res.json({ code: 0, data: notes, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/books/:id/notes - 添加笔记
 */
router.post('/:id/notes', (req, res) => {
  try {
    const { chapterTitle, text, noteText, color, cfiRange } = req.body;
    const result = db.prepare('INSERT INTO notes (book_id, chapter_title, text, note_text, color, cfi_range) VALUES (?, ?, ?, ?, ?, ?)').run(req.params.id, chapterTitle || '', text || '', noteText || '', color || 'y', cfiRange || '');
    res.json({ code: 0, data: { id: result.lastInsertRowid }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * DELETE /api/books/:id/notes/:noteId - 删除笔记
 */
router.delete('/:id/notes/:noteId', (req, res) => {
  try {
    db.prepare('DELETE FROM notes WHERE id = ? AND book_id = ?').run(req.params.noteId, req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/books/:id/settings - 获取阅读设置
 */
router.get('/:id/settings', (req, res) => {
  try {
    const row = db.prepare('SELECT reader_settings FROM books WHERE id = ?').get(req.params.id);
    res.json({ code: 0, data: row?.reader_settings ? JSON.parse(row.reader_settings) : null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * PUT /api/books/:id/settings - 保存阅读设置
 */
router.put('/:id/settings', (req, res) => {
  try {
    db.prepare('UPDATE books SET reader_settings = ? WHERE id = ?').run(JSON.stringify(req.body), req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/books/:id/settings - 保存阅读设置（兼容旧前端）
 */
router.post('/:id/settings', (req, res) => {
  try {
    db.prepare('UPDATE books SET reader_settings = ? WHERE id = ?').run(JSON.stringify(req.body), req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/books/:id/toc - 获取书籍目录
 * 对于 EPUB 文件，前端直接用 epub.js 解析，此接口作为 fallback
 */
router.get('/:id/toc', (req, res) => {
  try {
    const book = db.prepare('SELECT file_path FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });
    // 前端 epub.js 会自行解析目录，这里返回空列表
    res.json({ code: 0, data: [], message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

module.exports = router;

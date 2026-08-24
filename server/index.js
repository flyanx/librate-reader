const express = require('express');
const cors = require('cors');
const compression = require('compression');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const axios = require('axios');
const config = require('./config');
const db = require('./db');

// 确保数据目录存在
[config.BOOKS_DIR, path.dirname(config.DB_PATH), config.UPLOAD_DIR, config.CACHE_DIR,
  path.join(config.CACHE_DIR, 'epub'), path.join(config.UPLOAD_DIR, 'covers')].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    console.log(`[Librate] 创建目录: ${dir}`);
  }
});

const app = express();

// 中间件
// gzip 压缩（对 JSON/HTML/JS/CSS 很有效，图片/二进制默认不压缩）
// filter 排除已压缩的二进制资源，threshold 1KB 以下不压（避免 CPU 浪费）
app.use(compression({
  threshold: 1024,
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    const type = res.getHeader('Content-Type') || '';
    // 已压缩的媒体不重复压缩
    if (/image\/(webp|jpeg|png|gif)|video\/|audio\/|application\/(pdf|zip|epub\+zip|x-mobipocket|x-cbz|x-cbr)/i.test(type)) return false;
    return compression.filter(req, res);
  }
}));
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true }));

// 书籍文件服务（替代 express.static，解决中文/特殊字符路径问题）
// 每个路径段独立 encodeURIComponent 后由 express 通配匹配
app.get('/book-serve/*', (req, res) => {
  try {
    const subPath = req.params[0];
    // Express 已对 req.params[0] 做过一次 URL 解码，不再二次解码（避免 % 文件名崩溃）
    const filePath = path.join(config.BOOKS_DIR, subPath);

    // 路径穿越防护：确保最终路径在 BOOKS_DIR 内
    const resolvedPath = path.resolve(filePath);
    const resolvedBooksDir = path.resolve(config.BOOKS_DIR);
    if (!resolvedPath.startsWith(resolvedBooksDir + path.sep) && resolvedPath !== resolvedBooksDir) {
      return res.status(403).send('Forbidden');
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).send('Not found');
    }

    const stat = fs.statSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mimeMap = {
      '.epub': 'application/epub+zip',
      '.pdf': 'application/pdf',
      '.txt': 'text/plain; charset=utf-8',
      '.mobi': 'application/x-mobipocket-ebook',
      '.cbz': 'application/x-cbz',
      '.cbr': 'application/x-cbr',
    };
    res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=2592000');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Access-Control-Allow-Origin', '*');

    // HTTP Range 支持：pdf.js 等按字节区间按需读取，避免下载整个大文件
    const range = req.headers.range;
    if (range) {
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      if (m) {
        let start = m[1] ? parseInt(m[1], 10) : 0;
        let end = m[2] ? parseInt(m[2], 10) : stat.size - 1;
        if (isNaN(start)) start = 0;
        if (isNaN(end) || end >= stat.size) end = stat.size - 1;
        if (start > end || start >= stat.size) {
          res.status(416).setHeader('Content-Range', `bytes */${stat.size}`);
          return res.end();
        }
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
        res.setHeader('Content-Length', end - start + 1);
        return fs.createReadStream(filePath, { start, end }).pipe(res);
      }
    }
    res.setHeader('Content-Length', stat.size);
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// 上传目录
if (!fs.existsSync(config.UPLOAD_DIR)) {
  fs.mkdirSync(config.UPLOAD_DIR, { recursive: true });
}
app.use('/uploads', express.static(config.UPLOAD_DIR, { maxAge: '7d', etag: true }));

// 缓存目录（MOBI/AZW3 转换后的 EPUB 等文件，前端可通过 /cache 访问）
app.use('/cache', express.static(config.CACHE_DIR, { maxAge: '7d', etag: true }));

// 前端静态文件（SPA）
// Vite 构建产物分两类：
//   assets/<name>.<hash>.<ext> → 内容指纹文件名，可以强缓存 1 年 immutable
//   其他（index.html / favicon）        → 入口文件，不能强缓存，支持新版本即时生效
const publicDir = path.join(__dirname, 'public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir, {
    etag: true,
    lastModified: true,
    setHeaders: (res, filePath) => {
      // 只要包含 hash 的指纹文件（Vite 默认放在 assets/ 下）就给一年强缓存
      const norm = filePath.replace(/\\/g, '/');
      if (norm.includes('/assets/')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      } else if (norm.endsWith('index.html')) {
        // index.html 每次需要验证，避免前端发布后不生效
        res.setHeader('Cache-Control', 'no-cache');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    }
  }));
  // SPA fallback: 所有非 API、非静态文件请求返回 index.html
  app.get(/^(?!\/api|\/book-serve|\/books|\/uploads|\/cache|\/sw\.js|\/favicon\.svg).*/, (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(publicDir, 'index.html'));
  });
}

// multer 上传配置（字体文件上传）
// 限制：单个文件最大 20MB，仅允许 ttf/otf/woff/woff2 字体后缀
const upload = multer({
  dest: config.UPLOAD_DIR,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const okExt = /\.(ttf|otf|woff|woff2)$/i;
    if (okExt.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('仅支持 ttf/otf/woff/woff2 字体文件'));
    }
  }
});

// 注册路由
app.use('/api/books', require('./routes/books'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/folders', require('./routes/folders'));
app.use('/api/reader', require('./routes/reader'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/douban', require('./routes/douban'));
app.use('/api/backups', require('./routes/backup'));

// 文件上传接口（字体等资源）
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.json({ code: -1, data: null, message: '未接收到文件' });
  const url = `/uploads/${req.file.filename}`;
  res.json({ code: 0, data: { url, originalName: req.file.originalname }, message: 'ok' });
});

// 健康检查（含豆瓣API连通性检测）
app.get('/api/health', async (req, res) => {
  const result = { status: 'ok', uptime: process.uptime(), douban: { ok: false, latency: 0 } };

  if (config.DOUBAN_API_URL) {
    const start = Date.now();
    try {
      await axios.get(`${config.DOUBAN_API_URL}/v2/book/search?q=test`, { timeout: 5000 });
      result.douban = { ok: true, latency: Date.now() - start };
    } catch (e) {
      result.douban = { ok: false, latency: Date.now() - start, error: e.message };
    }
  }

  res.json({ code: 0, data: result, message: 'ok' });
});

// 全局笔记 API
app.get('/api/notes', (req, res) => {
  try {
    const notes = db.prepare(`
      SELECT n.id, n.book_id, n.text, n.note_text as note, n.color, n.cfi_range as cfi, n.chapter_title, n.created_at, b.title as book_title, b.cover_url
      FROM notes n LEFT JOIN books b ON n.book_id = b.id
      ORDER BY n.created_at DESC
    `).all();
    res.json({ code: 0, data: notes, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: [], message: err.message });
  }
});

app.put('/api/notes/:id', (req, res) => {
  try {
    const { note_text, color } = req.body;
    db.prepare('UPDATE notes SET note_text = ?, color = ? WHERE id = ?')
      .run(note_text || '', color || 'y', req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

app.delete('/api/notes/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM notes WHERE id = ?').run(req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

// 导出笔记
app.get('/api/notes/export', (req, res) => {
  try {
    const { book_id, format = 'md' } = req.query;
    let sql = `
      SELECT n.text, n.note_text as note, n.color, n.chapter_title, n.created_at, b.title as book_title
      FROM notes n LEFT JOIN books b ON n.book_id = b.id
    `;
    const params = [];
    if (book_id) {
      sql += ' WHERE n.book_id = ?';
      params.push(book_id);
    }
    sql += ' ORDER BY n.created_at DESC';
    const notes = db.prepare(sql).all(...params);

    if (format === 'txt') {
      let text = `笔记导出 — ${new Date().toLocaleString()}\n${'='.repeat(40)}\n\n`;
      for (const n of notes) {
        text += `【${n.book_title || '未知书籍'}】${n.chapter_title || ''}\n`;
        text += `原文：${n.text || ''}\n`;
        if (n.note) text += `批注：${n.note}\n`;
        text += `${n.created_at || ''}\n`;
        text += `${'-'.repeat(30)}\n\n`;
      }
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="notes-${Date.now()}.txt"`);
      return res.send(text);
    }

    // Markdown
    let md = `# 笔记导出\n\n> 导出时间：${new Date().toLocaleString()}\n\n---\n\n`;
    for (const n of notes) {
      md += `### ${n.book_title || '未知书籍'}${n.chapter_title ? ' — ' + n.chapter_title : ''}\n\n`;
      md += `> ${n.text || ''}\n\n`;
      if (n.note) md += `**批注：** ${n.note}\n\n`;
      md += `<small>${n.created_at || ''}</small>\n\n---\n\n`;
    }
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="notes-${Date.now()}.md"`);
    res.send(md);
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

// 调试信息：查看书籍目录和扫描状态
app.get('/api/debug/scan', (req, res) => {
  try {
    const scanDir = config.BOOKS_DIR;
    const exists = fs.existsSync(scanDir);
    let entries = [];
    if (exists) {
      const stat = fs.statSync(scanDir);
      entries = fs.readdirSync(scanDir, { withFileTypes: true }).slice(0, 20).map(e => ({
        name: e.name,
        isDir: e.isDirectory(),
      }));
      
      // 实际执行递归扫描，查看找到了多少文件
      const fileScanner = require('./services/fileScanner');
      const allFiles = fileScanner.scanDirectory(scanDir);
      
      res.json({
        code: 0,
        data: {
          BOOKS_DIR: scanDir,
          exists,
          isDirectory: exists && fs.statSync(scanDir).isDirectory(),
          stat: exists ? { size: stat.size, mtime: stat.mtime } : null,
          topEntries: entries,
          topEntriesTotal: fs.readdirSync(scanDir).length,
          scannedFiles: allFiles.length,
          // 前 10 个找到的文件（方便确认格式和路径）
          sampleFiles: allFiles.slice(0, 10).map(f => ({
            fileName: f.fileName,
            ext: f.ext,
            size: f.size,
            filePath: f.filePath,
          })),
          SUPPORTED_EXTENSIONS: config.SUPPORTED_EXTENSIONS,
          DB_PATH: config.DB_PATH,
          dbExists: fs.existsSync(config.DB_PATH),
          // 数据库中已有的书籍数量
          booksInDb: exists ? (() => { try { return db.prepare('SELECT COUNT(*) as c FROM books').get().c; } catch(e) { return 'DB error'; } })() : 'N/A',
        },
        message: 'ok',
      });
    } else {
      res.json({ code: 0, data: { BOOKS_DIR: scanDir, exists: false, error: '目录不存在' }, message: '目录不存在' });
    }
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

// 调试信息：检查指定书籍的文件可达性（用于排查 Docker 环境 EPUB 加载超时）
app.get('/api/debug/book/:id', (req, res) => {
  try {
    const book = db.prepare('SELECT id, title, file_path, file_url FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });

    const filePath = book.file_path;
    const fileExists = fs.existsSync(filePath);
    let fileStat = null;
    let readable = false;

    if (fileExists) {
      try {
        fileStat = fs.statSync(filePath);
        // 尝试读取前 4 字节验证可读
        const fd = fs.openSync(filePath, 'r');
        const buf = Buffer.alloc(4);
        fs.readSync(fd, buf, 0, 4, 0);
        fs.closeSync(fd);
        readable = true;
      } catch (e) {
        fileStat = { error: e.message };
      }
    }

    // 验证 file_url 是否正确
    let fileUrlTest = null;
    if (book.file_url) {
      fileUrlTest = {
        url: book.file_url,
        startsWithBookServe: book.file_url.startsWith('/book-serve/'),
        startsWithApiProxy: book.file_url.startsWith('/api/'),
      };
    }

    res.json({
      code: 0,
      data: {
        id: book.id,
        title: book.title,
        file_path: filePath,
        file_url: book.file_url,
        fileUrlAnalysis: fileUrlTest,
        fileExists,
        fileStat: fileStat ? { size: fileStat.size, isFile: fileStat.isFile() } : null,
        readable,
        BOOKS_DIR: config.BOOKS_DIR,
        // 路径是否在 BOOKS_DIR 下
        pathUnderBooksDir: filePath.startsWith(config.BOOKS_DIR),
        platform: process.platform,
        arch: process.arch,
      },
      message: 'ok',
    });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/translate - 百度翻译代理
 * 请求体: { text, from, to }
 * 需要环境变量 BAIDU_APPID 和 BAIDU_KEY
 */
app.post('/api/translate', async (req, res) => {
  try {
    const { text, from = 'auto', to = 'zh' } = req.body;
    if (!text) return res.json({ code: -1, data: null, message: '缺少文本' });

    const appid = process.env.BAIDU_APPID || '';
    const key = process.env.BAIDU_KEY || '';
    if (!appid || !key) {
      return res.json({ code: -1, data: null, message: '百度翻译未配置，请设置 BAIDU_APPID 和 BAIDU_KEY 环境变量' });
    }

    const salt = Date.now().toString();
    const sign = require('crypto').createHash('md5').update(appid + text + salt + key).digest('hex');
    const params = new URLSearchParams();
    params.append('q', text);
    params.append('from', from);
    params.append('to', to);
    params.append('appid', appid);
    params.append('salt', salt);
    params.append('sign', sign);
    const response = await fetch('https://fanyi-api.baidu.com/api/trans/vip/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });
    const data = await response.json();
    if (data.error_code) {
      return res.json({ code: -1, data: null, message: data.error_msg || '百度翻译失败' });
    }
    const result = data.trans_result?.map(r => r.dst).join('\n') || '';
    res.json({ code: 0, data: result, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

// 全文搜索
app.get('/api/search', (req, res) => {
  try {
    const { q } = req.query;
    const { search } = require('./services/fulltext');
    const results = search(q, 20);
    res.json({ code: 0, data: results, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

// 阅读统计
app.get('/api/stats', (req, res) => {
  try {
    // 汇总数据
    const totalBooks = db.prepare('SELECT COUNT(*) as count FROM books').get().count;
    const readingCount = db.prepare("SELECT COUNT(*) as count FROM books WHERE progress > 0 AND progress < 100").get().count;
    const finishedCount = db.prepare("SELECT COUNT(*) as count FROM books WHERE progress >= 100").get().count;
    const unreadCount = db.prepare("SELECT COUNT(*) as count FROM books WHERE progress = 0 OR progress IS NULL").get().count;
    const notesCount = db.prepare('SELECT COUNT(*) as count FROM notes').get().count;
    const avgProgress = db.prepare("SELECT AVG(progress) as avg FROM books WHERE progress > 0").get().avg || 0;

    // 月度阅读统计（按 last_read 归类）
    const monthly = db.prepare(`
      SELECT strftime('%Y-%m', last_read) as month, COUNT(*) as books
      FROM books WHERE last_read IS NOT NULL AND last_read != ''
      GROUP BY month ORDER BY month DESC LIMIT 12
    `).all();

    // 分类统计
    const byCategory = db.prepare(`
      SELECT COALESCE(c.name, '未分类') as name, COUNT(b.id) as count
      FROM books b LEFT JOIN categories c ON b.category_id = c.id
      GROUP BY c.id ORDER BY count DESC LIMIT 10
    `).all();

    // 每日阅读热力图（最近90天）
    const heatmap = db.prepare(`
      SELECT strftime('%Y-%m-%d', last_read) as date, COUNT(*) as count
      FROM books WHERE last_read IS NOT NULL AND last_read != ''
        AND last_read >= date('now', '-90 days')
      GROUP BY date ORDER BY date ASC
    `).all();

    // 最近阅读的书籍（最多5本）
    const recentBooks = db.prepare(`
      SELECT id, title, author, cover_url, progress, last_read
      FROM books WHERE last_read IS NOT NULL AND last_read != ''
      ORDER BY last_read DESC LIMIT 5
    `).all();

    res.json({
      code: 0,
      data: {
        totalBooks,
        readingCount,
        finishedCount,
        unreadCount,
        notesCount,
        avgProgress: Math.round(avgProgress),
        monthly,
        byCategory,
        heatmap,
        recentBooks
      },
      message: 'ok'
    });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

// 全局错误处理
app.use((err, req, res, next) => {
  console.error('[Error]', err.message);
  res.status(500).json({ code: -1, data: null, message: err.message || '服务器内部错误' });
});

// 启动服务
app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`[Librate] 服务已启动: http://0.0.0.0:${config.PORT}`);
  console.log(`[Librate] 书籍目录: ${config.BOOKS_DIR}`);
  console.log(`[Librate] 数据库: ${config.DB_PATH}`);
  console.log(`[Librate] 豆瓣 API: ${config.DOUBAN_API_URL || '(未配置)'}`);
  // 启动自动备份
  require('./services/backup').startAutoBackup();
});

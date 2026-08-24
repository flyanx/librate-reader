const express = require('express');
const router = express.Router();
const db = require('../db');
const fs = require('fs');
const path = require('path');
const epubParser = require('../services/epubParser');
const txtParser = require('../services/txtParser');
const pdfParser = require('../services/pdfParser');
const mobiConverter = require('../services/mobiConverter');
const comicParser = require('../services/comicParser');
const config = require('../config');

/**
 * 根据书籍记录解析文件扩展名
 */
function getExt(book) {
  return path.extname(book.file_path).toLowerCase();
}

/**
 * 获取书籍文件相对 BOOKS_DIR 的 URL 路径
 * 如果文件不在 BOOKS_DIR 下（如 WebDAV / NFS 挂载），返回 API 代理路径
 */
function getBookUrl(book) {
  const normalized = path.resolve(book.file_path).replace(/\\/g, '/');
  const normalizedRoot = path.resolve(config.BOOKS_DIR).replace(/\\/g, '/');
  if (normalized.startsWith(normalizedRoot + '/') || normalized === normalizedRoot) {
    const relativePath = path.relative(config.BOOKS_DIR, book.file_path).replace(/\\/g, '/');
    return `/books/${relativePath}`;
  }
  // 外部路径：通过 API 代理访问文件
  return `/api/reader/${book.id}/file`;
}

/**
 * 获取缓存文件相对 CACHE_DIR 的 URL 路径
 */
function getCacheUrl(filePath) {
  const relativePath = path.relative(config.CACHE_DIR, filePath).replace(/\\/g, '/');
  return `/cache/${relativePath}`;
}

/**
 * GET /api/reader/:id/content?chapter= - 获取章节内容
 * 根据文件扩展名调用不同的解析器：
 *  - .epub → epubParser.getChapter
 *  - .txt → txtParser.getChapter（chapter 为章节索引）
 *  - .pdf → 返回 { type: 'pdf', url }，前端用 pdf.js 渲染
 *  - .mobi/.azw3 → 转换为 EPUB，返回 { type: 'epub', url }，前端用 epub.js 加载
 *  - .cbz/.cbr → comicParser.getPage，返回 { type: 'image', data: base64 }
 */
router.get('/:id/content', async (req, res) => {
  try {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });

    // 安全校验：确保文件路径在书籍目录内
    const normalizedPath = path.resolve(book.file_path).replace(/\\/g, '/');
    const normalizedRoot = path.resolve(config.BOOKS_DIR).replace(/\\/g, '/');
    if (!normalizedPath.startsWith(normalizedRoot + '/')) {
      return res.json({ code: -1, data: null, message: '文件路径不合法' });
    }

    const ext = getExt(book);
    const chapter = req.query.chapter;

    if (ext === '.epub') {
      if (!chapter) return res.json({ code: -1, data: null, message: '请指定章节' });
      const content = await epubParser.getChapter(book.file_path, chapter);
      res.json({ code: 0, data: { content, type: 'html' }, message: 'ok' });
    } else if (ext === '.txt') {
      // TXT 章节索引（未指定时默认第 0 章）
      const content = txtParser.getChapter(book.file_path, chapter || 0);
      res.json({ code: 0, data: { content, type: 'text' }, message: 'ok' });
    } else if (ext === '.pdf') {
      // PDF 由前端 pdf.js 渲染，返回文件 URL
      res.json({ code: 0, data: { type: 'pdf', url: getBookUrl(book) }, message: 'ok' });
    } else if (ext === '.mobi' || ext === '.azw3') {
      // MOBI/AZW3 转换为 EPUB，前端用 epub.js 加载
      const epubPath = mobiConverter.convertToEpub(book.file_path);
      res.json({ code: 0, data: { type: 'epub', url: getCacheUrl(epubPath) }, message: 'ok' });
    } else if (ext === '.cbz' || ext === '.cbr') {
      // 漫画：chapter 作为页码索引，返回 base64 图片
      const page = await comicParser.getPage(book.file_path, chapter || 0);
      res.json({
        code: 0,
        data: {
          type: 'image',
          data: page.buffer.toString('base64'),
          mimeType: page.mimeType,
        },
        message: 'ok',
      });
    } else {
      res.json({ code: -1, data: null, message: '不支持的文件格式' });
    }
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/reader/:id/toc - 获取书籍目录
 * 根据文件格式调用对应解析器
 */
router.get('/:id/toc', async (req, res) => {
  try {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });

    const ext = getExt(book);
    let toc = [];

    if (ext === '.epub') {
      toc = await epubParser.getToc(book.file_path);
    } else if (ext === '.txt') {
      toc = txtParser.getToc(book.file_path);
    } else if (ext === '.pdf') {
      toc = await pdfParser.getToc(book.file_path);
    } else if (ext === '.mobi' || ext === '.azw3') {
      // 转换为 EPUB 后提取目录
      const epubPath = mobiConverter.convertToEpub(book.file_path);
      toc = await epubParser.getToc(epubPath);
    } else if (ext === '.cbz' || ext === '.cbr') {
      toc = await comicParser.getToc(book.file_path);
    }

    res.json({ code: 0, data: toc, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/reader/:id/pages?page= - 漫画分页（返回 base64 图片）
 * 仅支持 .cbz / .cbr 格式
 */
router.get('/:id/pages', async (req, res) => {
  try {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });

    const ext = getExt(book);
    if (ext !== '.cbz' && ext !== '.cbr') {
      return res.json({ code: -1, data: null, message: '该接口仅支持漫画格式（CBZ/CBR）' });
    }

    const page = req.query.page || 0;
    const result = await comicParser.getPage(book.file_path, page);
    res.json({
      code: 0,
      data: {
        type: 'image',
        data: result.buffer.toString('base64'),
        mimeType: result.mimeType,
        page: parseInt(page, 10),
      },
      message: 'ok',
    });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/reader/:id/comic-image?page=N - 直接返回漫画图片二进制流
 * 仅支持 .cbz / .cbr 格式，避免 base64 编解码开销
 */
router.get('/:id/comic-image', async (req, res) => {
  try {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.status(404).end();

    const ext = getExt(book);
    if (ext !== '.cbz' && ext !== '.cbr') {
      return res.status(400).send('仅支持漫画格式');
    }

    const page = parseInt(req.query.page || 0, 10);
    const result = await comicParser.getPage(book.file_path, page);
    res.set('Content-Type', result.mimeType);
    res.set('Cache-Control', 'public, max-age=3600');
    res.send(result.buffer);
  } catch (err) {
    console.error('[comic-image] error:', err.message);
    res.status(500).send('图片加载失败');
  }
});

/**
 * GET /api/reader/:id/comic-info - 返回漫画基本信息（总页数等）
 * 仅支持 .cbz / .cbr 格式
 */
router.get('/:id/comic-info', async (req, res) => {
  try {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });

    const ext = getExt(book);
    if (ext !== '.cbz' && ext !== '.cbr') {
      return res.json({ code: -1, data: null, message: '该接口仅支持漫画格式' });
    }

    const pages = await comicParser.getPages(book.file_path);
    res.json({
      code: 0,
      data: {
        total: pages.length,
        type: ext.replace('.', ''),
      },
      message: 'ok',
    });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/reader/:id/pdf-info - 返回 PDF 页数信息
 * 仅支持 .pdf 格式
 */
router.get('/:id/pdf-info', async (req, res) => {
  try {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });

    const ext = getExt(book);
    if (ext !== '.pdf') {
      return res.json({ code: -1, data: null, message: '该接口仅支持 PDF 格式' });
    }

    const pageCount = await pdfParser.getPageCount(book.file_path);
    const meta = await pdfParser.getMetadata(book.file_path);
    res.json({
      code: 0,
      data: {
        type: 'pdf',
        url: getBookUrl(book),
        pageCount,
        title: meta.title,
        author: meta.author,
      },
      message: 'ok',
    });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/reader/:id/progress - 获取阅读进度
 */
router.get('/:id/progress', (req, res) => {
  try {
    const book = db.prepare('SELECT progress, last_read FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.json({ code: -1, data: null, message: '书籍不存在' });
    res.json({ code: 0, data: { progress: book.progress, last_read: book.last_read }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/reader/:id/progress - 保存阅读进度
 */
router.post('/:id/progress', (req, res) => {
  try {
    const { progress } = req.body;
    db.prepare(`
      UPDATE books SET
        progress = ?,
        last_read = datetime('now', 'localtime'),
        updated_at = datetime('now', 'localtime')
      WHERE id = ?
    `).run(progress, req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/reader/:id/bookmark - 添加书签
 */
router.post('/:id/bookmark', (req, res) => {
  try {
    const { chapter_href, chapter_title, cfirange, element_cfi, progress } = req.body;
    const result = db.prepare(`
      INSERT INTO bookmarks (book_id, chapter_href, chapter_title, cfirange, element_cfi, progress)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(req.params.id, chapter_href, chapter_title, cfirange, element_cfi, progress || 0);

    res.json({ code: 0, data: { id: result.lastInsertRowid }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * DELETE /api/reader/:id/bookmark/:bookmarkId - 删除书签
 */
router.delete('/:id/bookmark/:bookmarkId', (req, res) => {
  try {
    db.prepare('DELETE FROM bookmarks WHERE id = ? AND book_id = ?').run(req.params.bookmarkId, req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/reader/:id/bookmarks - 获取书签列表
 */
router.get('/:id/bookmarks', (req, res) => {
  try {
    const bookmarks = db.prepare(
      'SELECT * FROM bookmarks WHERE book_id = ? ORDER BY progress DESC'
    ).all(req.params.id);
    res.json({ code: 0, data: bookmarks, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * POST /api/reader/:id/note - 添加笔记
 */
router.post('/:id/note', (req, res) => {
  try {
    const { chapter_title, text, note_text, color, cfi_range } = req.body;
    const result = db.prepare(`
      INSERT INTO notes (book_id, chapter_title, text, note_text, color, cfi_range)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(req.params.id, chapter_title, text, note_text, color || '#FFEB3B', cfi_range || '');

    res.json({ code: 0, data: { id: result.lastInsertRowid }, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/reader/:id/notes - 获取笔记列表
 */
router.get('/:id/notes', (req, res) => {
  try {
    const notes = db.prepare(
      'SELECT * FROM notes WHERE book_id = ? ORDER BY created_at DESC'
    ).all(req.params.id);
    res.json({ code: 0, data: notes, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * PUT /api/reader/:bookId/note - 编辑笔记（批注内容和颜色）
 */
router.put('/:bookId/note', (req, res) => {
  try {
    const { id, note_text, color } = req.body
    if (!id) return res.json({ code: -1, data: null, message: '缺少笔记 ID' })
    db.prepare('UPDATE notes SET note_text = ?, color = ? WHERE id = ? AND book_id = ?')
      .run(note_text || '', color || 'y', id, req.params.bookId)
    res.json({ code: 0, data: null, message: 'ok' })
  } catch (err) { res.json({ code: -1, data: null, message: err.message }) }
})

/**
 * DELETE /api/reader/:id/note/:noteId - 删除笔记
 */
router.delete('/:id/note/:noteId', (req, res) => {
  try {
    db.prepare('DELETE FROM notes WHERE id = ? AND book_id = ?').run(req.params.noteId, req.params.id);
    res.json({ code: 0, data: null, message: 'ok' });
  } catch (err) {
    res.json({ code: -1, data: null, message: err.message });
  }
});

/**
 * GET /api/reader/:id/file - 代理访问书籍文件
 * 用于 BOOKS_DIR 之外的文件（WebDAV / NFS / SMB 挂载路径）
 * 前端通过此 API 读取 EPUB/PDF 等文件，无需静态文件服务覆盖
 */
router.get('/:id/file', async (req, res) => {
  try {
    const book = db.prepare('SELECT file_path FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.status(404).send('书籍不存在');

    // 安全校验：确保文件路径合法
    const normalizedPath = path.resolve(book.file_path).replace(/\\/g, '/');
    const forbidden = ['/etc', '/proc', '/sys', '/boot', '/dev', '/root', '/usr', '/bin', '/sbin', '/lib', '/run'];
    if (forbidden.some(p => normalizedPath === p || normalizedPath.startsWith(p + '/'))) {
      return res.status(403).send('路径不允许访问');
    }

    if (!fs.existsSync(book.file_path)) {
      return res.status(404).send('文件不存在');
    }

    // 根据扩展名设置 Content-Type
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
    res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=2592000');

    // 流式传输文件，避免大文件占满内存；支持 HTTP Range（pdf.js 按需取字节）
    const stat = fs.statSync(book.file_path);
    res.setHeader('Accept-Ranges', 'bytes');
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
        return fs.createReadStream(book.file_path, { start, end }).pipe(res);
      }
    }
    res.setHeader('Content-Length', stat.size);
    const stream = fs.createReadStream(book.file_path);
    stream.pipe(res);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

module.exports = router;
